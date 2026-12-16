import { describe, expect, it } from 'vitest';
import { ArtifactIdentity } from './identity/artifactIdentity';
import { ArtifactStorageAdapter } from './storage/artifactStorageAdapter';
import { DEFAULT_PREFS } from '@/lib/factories';
import type { AppNotification } from '@/types';

/** Faux `db` minimal qui enregistre les requêtes (`where`) et livre des documents. */
function fakeDb() {
  const queries: { path: string; where?: [string, string, unknown] }[] = [];
  const docs: Record<string, Record<string, unknown>[]> = {};
  const snap = (bodies: Record<string, unknown>[]): ClaudeQuerySnapshot =>
    ({
      docs: bodies.map((b) => ({ id: String(b.id), exists: true, data: () => Object.freeze(b), metadata: { fromCache: false, hasPendingWrites: false } })),
      metadata: { fromCache: false, hasPendingWrites: false },
    }) as unknown as ClaudeQuerySnapshot;
  const query = (path: string, where?: [string, string, unknown]): ClaudeQuery =>
    ({
      where: (f: string, op: string, v: unknown) => query(path, [f, op, v]),
      onSnapshot: (next: (s: ClaudeQuerySnapshot) => void) => {
        queries.push({ path, ...(where ? { where } : {}) });
        queueMicrotask(() => next(snap(docs[path] ?? [])));
        return () => undefined;
      },
      get: () => Promise.resolve(snap(docs[path] ?? [])),
    }) as unknown as ClaudeQuery;
  const db = { collection: (path: string) => query(path), doc: () => ({}) } as unknown as ClaudeDb;
  return { db, queries, docs };
}

const fallback = { subscribePrefs: () => () => undefined, savePrefs: () => Promise.resolve() };

describe('ArtifactStorageAdapter v2', () => {
  it('abonne notifications et abonnements filtrés sur l’utilisateur courant', async () => {
    const { db, queries, docs } = fakeDb();
    const n: AppNotification = { id: 'nnnnnnnnnnnn', userId: 'u_me', boardId: 'bbbbbbbbbbbb', type: 'mention', actorId: 'u_x', data: {}, createdAt: '2026-12-01T00:00:00.000Z', read: false };
    docs.notifications = [n as unknown as Record<string, unknown>, { id: 'bad', userId: 'u_me', type: 'pirate' }];
    const adapter = new ArtifactStorageAdapter(db, 'u_me', fallback);
    const got: unknown[] = [];
    adapter.subscribe('notifications', (s) => got.push(...s.entities), () => undefined);
    adapter.subscribe('subscriptions', () => undefined, () => undefined);
    adapter.subscribe('automations', () => undefined, () => undefined);
    await Promise.resolve();
    expect(queries).toEqual([
      { path: 'notifications', where: ['userId', '==', 'u_me'] },
      { path: 'subscriptions', where: ['userId', '==', 'u_me'] },
      { path: 'automations' },
    ]);
    expect(got).toEqual([n]);
  });

  it('sans identité : collections personnelles vides, sans requête', async () => {
    const { db, queries } = fakeDb();
    const adapter = new ArtifactStorageAdapter(db, null, fallback);
    let delivered = false;
    adapter.subscribe('notifications', (s) => (delivered = s.entities.length === 0), () => undefined);
    await Promise.resolve();
    expect(delivered).toBe(true);
    expect(queries).toEqual([]);
    expect(DEFAULT_PREFS.backgroundMotion).toBe('on');
  });
});

describe('ArtifactIdentity.email', () => {
  it('lit l’adresse de user.me() (scope email), null sinon', async () => {
    const user = { me: () => Promise.resolve({ email: 'a@b.fr' }), email: () => Promise.resolve(null) } as unknown as ClaudeUser;
    await expect(new ArtifactIdentity(user).email()).resolves.toBe('a@b.fr');
    const none = { me: () => Promise.resolve({ email: null }), email: () => Promise.resolve(null) } as unknown as ClaudeUser;
    await expect(new ArtifactIdentity(none).email()).resolves.toBeNull();
    await expect(new ArtifactIdentity(null).email()).resolves.toBeNull();
  });
});
