import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { actions } from '../actions';
import { initStore, resetStoreForTests, useStore } from '../store';
import { WRITE_DEBOUNCE_MS } from '../sync';
import { selectCardByRef, selectCardRef, selectEmailSubscription } from './selectorsV2';
import { makeBoard, makeCard, makeList } from '@/lib/factories';
import { normalizeBoard, normalizeCard } from '@/lib/normalize';
import { createTestPlatform } from '@/platform/testing';
import { FakeStorage } from '@/test/fakeStorage';
import { ME, member, state } from '@/test/setup';
import type { Board, Card } from '@/types';

let storage: FakeStorage;

async function boot(email: string | null = 'moi@exemple.fr'): Promise<void> {
  storage = new FakeStorage();
  resetStoreForTests();
  useStore.setState((s) => ({ sync: { ...s.sync, status: 'loading', confirmed: false } }));
  const platform = createTestPlatform({ storage });
  platform.identity.me = () => Promise.resolve(member(ME));
  platform.identity.email = () => Promise.resolve(email);
  await initStore(platform);
}

const tick = async (ms = WRITE_DEBOUNCE_MS): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms);
};

/** Documents « anciens » : sans `key`, sans `number` (comme les tableaux importés de Trello). */
function legacy(): { board: Board; cards: Card[] } {
  const board = normalizeBoard({ ...makeBoard({ title: 'Suivi des correctifs', ownerId: ME }), id: 'boardLEGACY1' })!;
  const list = makeList({ id: 'listLEGACY01', boardId: board.id, title: 'À faire', pos: 1 });
  const cards = ['b', 'a', 'c'].map((t, i) =>
    normalizeCard({
      ...makeCard({ id: `card${t.repeat(8)}`, boardId: board.id, listId: list.id, title: t, pos: i, createdBy: ME }),
      createdAt: `2024-01-0${i + 1}T00:00:00.000Z`,
    })!,
  );
  storage.emit('boards', [board]);
  storage.emit('lists', [list]);
  storage.emit('cards', cards);
  return { board, cards };
}

beforeEach(async () => {
  vi.useFakeTimers();
  await boot();
});

afterEach(() => {
  resetStoreForTests();
  vi.useRealTimers();
});

describe('compatibilité des données existantes (v2)', () => {
  it('dérive préfixe et numéros en mémoire sans rien écrire au chargement', async () => {
    storage.emitEmpty();
    storage.autoResolve = true;
    const { board, cards } = legacy();
    expect(state().boards[board.id]?.key).toBe('SDC');
    expect(cards.map((c) => state().cards[c.id]?.number)).toEqual([1, 2, 3]);
    expect(selectCardRef(state(), cards[1]!.id)).toBe('SDC-2');
    expect(selectCardByRef(state(), 'sdc-3')?.id).toBe(cards[2]!.id);
    await tick(2000);
    expect(storage.writes).toEqual([]);
    // Un nouvel instantané identique ne recrée pas les cartes (références stables).
    const before = state().cards;
    storage.emit('cards', cards.map((c) => ({ ...c })));
    expect(state().cards).toBe(before);
  });

  it('enregistre le numéro dérivé à la première modification, et numérote les nouvelles cartes après', async () => {
    storage.emitEmpty();
    storage.autoResolve = true;
    const { cards } = legacy();
    actions.updateCard(cards[0]!.id, { title: 'b modifiée' });
    const id = actions.createCard({ listId: 'listLEGACY01', title: 'Nouvelle' })!;
    await tick();
    const written = storage.writes.filter((w) => w.collection === 'cards').map((w) => w.body as Card);
    expect(written.find((c) => c.id === cards[0]!.id)?.number).toBe(1);
    expect(written.find((c) => c.id === id)?.number).toBe(4);
    expect(storage.writes.some((w) => w.collection === 'boards')).toBe(false);
  });

  it('une collection v2 illisible n’empêche pas le chargement', () => {
    storage.failCollection('notifications');
    storage.failCollection('automations');
    for (const c of ['boards', 'lists', 'cards', 'activity', 'files', 'github', 'subscriptions'] as const) storage.emit(c, []);
    storage.emitPrefs(null);
    expect(state().sync.status).toBe('ready');
    expect(state().sync.confirmed).toBe(true);
  });
});

describe('abonnement e-mail (SPEC §9)', () => {
  it('prend l’adresse de l’identité et écrit subscriptions/{userId}', async () => {
    storage.emitEmpty();
    storage.autoResolve = true;
    await expect(actions.subscribeEmail({ mode: 'hourly', types: ['mention', 'assigned'] })).resolves.toEqual({ ok: true });
    expect(selectEmailSubscription(state())).toMatchObject({ id: ME, email: 'moi@exemple.fr', mode: 'hourly', types: ['assigned', 'mention'], enabled: true });
    expect(state().prefs.emailOptIn).toBe(true);
    await tick();
    expect(storage.writes.find((w) => w.collection === 'subscriptions')?.id).toBe(ME);
    actions.updateEmailSubscription({ mode: 'daily' });
    expect(selectEmailSubscription(state())?.mode).toBe('daily');
    actions.unsubscribeEmail();
    await tick();
    expect(storage.writes.some((w) => w.kind === 'remove' && w.collection === 'subscriptions')).toBe(true);
    expect(state().prefs.emailOptIn).toBe(false);
  });

  it('sans adresse connue : refus explicite, ou adresse fournie', async () => {
    await boot(null);
    storage.emitEmpty();
    await expect(actions.subscribeEmail({ mode: 'daily' })).resolves.toEqual({ ok: false, reason: 'no_email' });
    await expect(actions.subscribeEmail({ mode: 'daily', email: 'pas-une-adresse' })).resolves.toEqual({ ok: false, reason: 'invalid_email' });
    await expect(actions.subscribeEmail({ mode: 'daily', email: 'a@b.fr' })).resolves.toEqual({ ok: true });
  });
});
