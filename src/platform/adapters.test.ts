import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockCalendar } from './calendar/mock';
import { cardMarker, extractCardId } from './calendar/types';
import { createUnavailableCalendar } from './calendar/unavailable';
import { ArtifactIdentity } from './identity/artifactIdentity';
import { LocalIdentity } from './identity/localIdentity';
import { detectPlatform } from './index';
import { MemoryStore } from './kv';
import { ArtifactStorageAdapter } from './storage/artifactStorageAdapter';
import { LocalStorageAdapter } from './storage/localStorageAdapter';
import { StorageError } from './types';
import { DEFAULT_PREFS, makeBoard } from '@/lib/factories';

/** Faux espace de noms `db` : enregistre les appels ; les instantanés livrés sont gelés. */
function fakeDb() {
  const calls: { op: string; path: string; body?: Record<string, unknown> }[] = [];
  const listeners = new Map<string, (snap: ClaudeQuerySnapshot) => void>();
  let failNext: ClaudeDbError | null = null;
  const verb = (op: string, path: string, body?: Record<string, unknown>) => {
    calls.push({ op, path, ...(body ? { body } : {}) });
    if (failNext) {
      const e = failNext;
      failNext = null;
      // Le vrai `db` rejette avec un objet `{ code, message }`, pas une Error.
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      return Promise.reject(e);
    }
    return Promise.resolve();
  };
  const doc = (path: string): ClaudeDocumentReference =>
    ({
      id: path.split('/').at(-1),
      path,
      set: (body: Record<string, unknown>) => verb('set', path, body),
      delete: () => verb('delete', path),
      onSnapshot: (next: (s: ClaudeDocumentSnapshot) => void) => {
        listeners.set(path, next as unknown as (snap: ClaudeQuerySnapshot) => void);
        return () => undefined;
      },
    }) as unknown as ClaudeDocumentReference;
  const db = {
    doc,
    collection: (path: string) =>
      ({
        path,
        onSnapshot: (next: (s: ClaudeQuerySnapshot) => void) => {
          listeners.set(path, next);
          return () => undefined;
        },
      }) as unknown as ClaudeCollectionReference,
  };
  const snapDoc = (id: string, body: Record<string, unknown> | undefined, fromCache = false): ClaudeDocumentSnapshot =>
    Object.freeze({ id, exists: body !== undefined, data: () => body, metadata: { fromCache, hasPendingWrites: false } });
  return {
    db,
    calls,
    failWith: (e: ClaudeDbError) => {
      failNext = e;
    },
    emit(path: string, docs: ClaudeDocumentSnapshot[], fromCache = false) {
      listeners.get(path)?.({ docs, size: docs.length, empty: docs.length === 0, docChanges: () => [], metadata: { fromCache, hasPendingWrites: false } });
    },
    emitDoc(path: string, body: Record<string, unknown> | undefined, fromCache = false) {
      (listeners.get(path) as unknown as (s: ClaudeDocumentSnapshot) => void)(snapDoc(path.split('/').at(-1)!, body, fromCache));
    },
    snapDoc,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

const fallback = () => new LocalStorageAdapter(new MemoryStore());

describe('ArtifactStorageAdapter (capacité db)', () => {
  it('écrit un document par entité, en JSON pur, au chemin collection/id', async () => {
    const f = fakeDb();
    const adapter = new ArtifactStorageAdapter(f.db, 'u_moi', fallback());
    const board = Object.freeze(makeBoard({ title: 'B', ownerId: 'u_moi' }));
    await adapter.put('boards', board);
    await adapter.remove('boards', board.id);
    expect(f.calls.map((c) => `${c.op} ${c.path}`)).toEqual([`set boards/${board.id}`, `delete boards/${board.id}`]);
    expect(f.calls[0]?.body).toEqual(JSON.parse(JSON.stringify(board)));
    expect(Object.isFrozen(f.calls[0]?.body)).toBe(false);
  });

  it('assainit les instantanés et garde la référence d’un document inchangé', () => {
    const f = fakeDb();
    const adapter = new ArtifactStorageAdapter(f.db, 'u_moi', fallback());
    const onData = vi.fn();
    adapter.subscribe('boards', onData, vi.fn());
    const body = Object.freeze({ ...makeBoard({ title: 'B', ownerId: 'x' }), id: 'ignoré' });
    const docs = [f.snapDoc('boardAAAAAAA', body), f.snapDoc('cassé', { title: 3 })];
    f.emit('boards', docs, true);
    f.emit('boards', docs, false);
    const [first, second] = onData.mock.calls.map((c) => (c[0] as { entities: { id: string }[] }).entities);
    expect(first).toHaveLength(1);
    expect(first?.[0]?.id).toBe('boardAAAAAAA');
    expect(second?.[0]).toBe(first?.[0]);
    expect(onData.mock.calls[0]?.[0]).toMatchObject({ fromCache: true });
  });

  it('traduit les erreurs et réessaie une fois sur « unavailable »', async () => {
    vi.useFakeTimers();
    const f = fakeDb();
    const adapter = new ArtifactStorageAdapter(f.db, 'u_moi', fallback());
    const board = makeBoard({ title: 'B', ownerId: 'u_moi' });
    f.failWith({ code: 'unavailable', message: 'x' });
    const p = adapter.put('boards', board);
    await vi.advanceTimersByTimeAsync(2000);
    await expect(p).resolves.toBeUndefined();
    expect(f.calls).toHaveLength(2);
    f.failWith({ code: 'quota_exceeded', message: 'plein' });
    await expect(adapter.put('boards', board)).rejects.toMatchObject({ code: 'quota' });
    // Code inconnu = « unavailable » (contrat) : réessayé une fois.
    const before = f.calls.length;
    f.failWith({ code: 'code_futur', message: '?' });
    const unknown = adapter.put('boards', board);
    await vi.advanceTimersByTimeAsync(2000);
    await expect(unknown).resolves.toBeUndefined();
    expect(f.calls.length).toBe(before + 2);
    f.failWith({ code: 'revoked', message: 'retiré' });
    await expect(adapter.put('boards', board)).rejects.toBeInstanceOf(StorageError);
  });

  it('refuse un document trop gros sans l’envoyer', async () => {
    const f = fakeDb();
    const adapter = new ArtifactStorageAdapter(f.db, 'u_moi', fallback());
    const board = makeBoard({ title: 'B', ownerId: 'u_moi', description: 'x'.repeat(300_000) });
    await expect(adapter.put('boards', board)).rejects.toMatchObject({ code: 'too_large' });
    expect(f.calls).toEqual([]);
  });

  it('range les préférences dans data/users/<id>/prefs, ou en local sans identité', async () => {
    const f = fakeDb();
    const adapter = new ArtifactStorageAdapter(f.db, 'u_moi', fallback());
    const onPrefs = vi.fn();
    adapter.subscribePrefs(onPrefs, vi.fn());
    f.emitDoc('data/users/u_moi/prefs', undefined, false);
    expect(onPrefs).toHaveBeenCalledWith({ prefs: null, fromCache: false });
    await adapter.savePrefs(DEFAULT_PREFS);
    expect(f.calls[0]?.path).toBe('data/users/u_moi/prefs');

    const anonymous = new ArtifactStorageAdapter(f.db, null, fallback());
    await anonymous.savePrefs(DEFAULT_PREFS);
    expect(f.calls).toHaveLength(1);
  });
});

describe('LocalStorageAdapter', () => {
  it('stocke une clé par entité et relit en assainissant', async () => {
    const kv = new MemoryStore();
    const adapter = new LocalStorageAdapter(kv);
    const board = makeBoard({ title: 'B', ownerId: 'moi' });
    await adapter.put('boards', board);
    kv.set('flowboard:v1:boards:cassé', '{pas du json');
    expect(kv.keys('flowboard:v1:boards:')).toHaveLength(2);
    expect(await adapter.load('boards')).toEqual([board]);
    await adapter.remove('boards', board.id);
    expect(await adapter.load('boards')).toEqual([]);
    expect(adapter.kind).toBe('memory');
  });
});

describe('identité', () => {
  it('artifact : ne renvoie que des valeurs « absentes » sans capacité user', async () => {
    const identity = new ArtifactIdentity(null);
    expect((await identity.me()).id).toBe('');
    expect(await identity.profiles(['u_a'])).toMatchObject({ u_a: { name: '' } });
    expect(await identity.search('')).toEqual([]);
    expect(await identity.canWrite()).toBeNull();
  });

  it('artifact : résout les profils par lot', async () => {
    const user = {
      me: () => Promise.resolve({ id: 'u_moi', name: 'Moi', avatarUrl: 'data:,', color: '#123456', email: null, isOwner: true, canEdit: true }),
      profiles: vi.fn((ids: readonly string[]) =>
        Promise.resolve(Object.fromEntries(ids.map((id) => [id, { id, name: id === 'u_a' ? 'Ada' : '', avatarUrl: 'data:,', color: '#000000', email: null, isMe: false, guest: false, roles: null }]))),
      ),
      search: () => Promise.resolve([]),
      can: () => Promise.resolve(true),
    } as unknown as ClaudeUser;
    const identity = new ArtifactIdentity(user);
    expect((await identity.me()).id).toBe('u_moi');
    const profiles = await identity.profiles(['u_a', 'u_b', 'u_a']);
    expect(profiles.u_a?.name).toBe('Ada');
    expect(profiles.u_b?.name).toBe('');
    expect(user.profiles).toHaveBeenCalledTimes(1);
  });

  it('autonome : profil local et membres locaux', async () => {
    const identity = new LocalIdentity(new MemoryStore());
    const me = await identity.me();
    expect(me.name).toBe('Moi');
    const bob = identity.local.add({ name: 'Bob' });
    expect((await identity.search('bo')).map((m) => m.name)).toEqual(['Bob']);
    expect((await identity.profiles([bob.id]))[bob.id]?.name).toBe('Bob');
    identity.local.adopt([{ id: 'imp_x', name: 'Importé' }]);
    expect((await identity.profiles(['imp_x'])).imp_x?.name).toBe('Importé');
  });
});

describe('plateforme et agenda', () => {
  it('détecte l’artifact par window.claude.use', () => {
    expect(detectPlatform()).toBe('standalone');
    window.claude = { use: () => Promise.resolve(null) };
    expect(detectPlatform()).toBe('artifact');
    delete window.claude;
  });

  it('agenda indisponible : statut clair et rejets propres', async () => {
    const cal = createUnavailableCalendar('raison');
    expect(cal.status()).toEqual({ state: 'unavailable', reason: 'raison' });
    await expect(cal.listCalendars()).rejects.toMatchObject({ code: 'unavailable' });
  });

  it('agenda factice : connexion, création liée à une carte, lecture seule', async () => {
    const cal = createMockCalendar({ latency: 0, now: new Date(2026, 11, 15) });
    await expect(cal.listCalendars()).rejects.toMatchObject({ code: 'not_connected' });
    expect((await cal.connect()).state).toBe('connected');
    const event = await cal.createEvent({
      calendarId: 'principal',
      title: 'Travail',
      start: new Date(2026, 11, 16, 9).toISOString(),
      end: new Date(2026, 11, 16, 10).toISOString(),
      description: `Notes\n${cardMarker('abcdefABCDEF')}`,
    });
    expect(event.cardId).toBe('abcdefABCDEF');
    expect(extractCardId('rien')).toBeUndefined();
    await expect(cal.createEvent({ calendarId: 'feries', title: 'x', start: event.start, end: event.end })).rejects.toMatchObject({ code: 'denied' });
  });
});
