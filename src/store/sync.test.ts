import { COLLECTION_NAMES } from '@/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { actions } from './actions';
import { initStore, resetStoreForTests, useStore } from './store';
import { MAX_INFLIGHT, WRITE_DEBOUNCE_MS } from './sync';
import { ME, member, state } from '@/test/setup';
import { FakeStorage } from '@/test/fakeStorage';
import { DEFAULT_PREFS } from '@/lib/factories';
import { createTestPlatform } from '@/platform/testing';
import { StorageError } from '@/platform/types';
import { toastStore } from '@/ui/Toast/toastStore';
import type { Board, Card, ID } from '@/types';

let storage: FakeStorage;

async function boot(): Promise<void> {
  storage = new FakeStorage();
  resetStoreForTests();
  useStore.setState((s) => ({ sync: { ...s.sync, status: 'loading', confirmed: false } }));
  const platform = createTestPlatform({ storage });
  platform.identity.me = () => Promise.resolve(member(ME));
  await initStore(platform);
}

const tick = async (ms = WRITE_DEBOUNCE_MS): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms);
};

beforeEach(async () => {
  vi.useFakeTimers();
  await boot();
});

afterEach(() => {
  resetStoreForTests();
  vi.useRealTimers();
});

describe('synchronisation avec le StorageAdapter', () => {
  it('s’abonne une fois par collection et passe « prêt » à la première livraison, sans rien écrire', async () => {
    expect(storage.subscribeCount).toBe(COLLECTION_NAMES.length);
    expect(state().sync.status).toBe('loading');
    storage.emitEmpty();
    expect(state().sync.status).toBe('ready');
    expect(state().sync.confirmed).toBe(true);
    await tick(5000);
    expect(storage.writes).toEqual([]);
  });

  it('passe « injoignable » après 10 s sans réponse, puis « prêt » à l’arrivée des données', async () => {
    // initStore ne lance pas le minuteur : c'est beginLoading (startApp) qui le fait.
    const { beginLoading } = await import('./store');
    beginLoading();
    await tick(10_000);
    expect(state().sync.status).toBe('unreachable');
    storage.emitEmpty();
    expect(state().sync.status).toBe('ready');
  });

  it('regroupe les écritures (300 ms) et n’écrit que les entités modifiées', async () => {
    storage.emitEmpty();
    storage.autoResolve = true;
    const boardId = actions.createBoard({ title: 'B' })!;
    const listId = actions.createList(boardId, 'L')!;
    await tick(WRITE_DEBOUNCE_MS - 50);
    expect(storage.writes).toEqual([]);
    await tick(50);
    const written = storage.writes.map((w) => `${w.kind}:${w.collection ?? ''}`).sort();
    // tableau, liste, 2 activités, préférences (récents)
    expect(written).toEqual(['prefs:', 'put:activity', 'put:activity', 'put:boards', 'put:lists']);
    storage.writes.length = 0;
    actions.renameList(listId, 'L2');
    actions.renameList(listId, 'L3');
    await tick();
    const lists = storage.writes.filter((w) => w.collection === 'lists');
    expect(lists).toHaveLength(1);
    expect((lists[0]?.body as { title: string }).title).toBe('L3');
    expect(storage.writes.some((w) => w.collection === 'boards')).toBe(false);
  });

  it('n’écrit qu’une fois à la fois par document', async () => {
    storage.emitEmpty();
    const boardId = actions.createBoard({ title: 'B' })!;
    await tick();
    const boardWrites = () => storage.writes.filter((w) => w.collection === 'boards');
    expect(boardWrites()).toHaveLength(1);
    actions.updateBoard(boardId, { title: 'B2' });
    await tick(2000);
    expect(boardWrites()).toHaveLength(1); // la première écriture n'a pas encore répondu
    storage.resolveAll();
    await tick(0);
    await tick();
    expect(boardWrites()).toHaveLength(2);
    expect((boardWrites()[1]?.body as Board).title).toBe('B2');
  });

  it('limite le nombre d’écritures simultanées puis écoule le reste', async () => {
    storage.emitEmpty();
    const boardId = actions.createBoard({ title: 'B' })!;
    for (let i = 0; i < 20; i += 1) actions.createList(boardId, `L${i}`);
    await tick();
    expect(storage.pendingCount).toBe(MAX_INFLIGHT);
    for (let round = 0; round < 10 && storage.pendingCount > 0; round += 1) {
      storage.resolveAll();
      await tick(0);
      expect(storage.pendingCount).toBeLessThanOrEqual(MAX_INFLIGHT);
    }
    // 1 tableau + 20 listes + 21 activités + préférences
    expect(storage.writes).toHaveLength(43);
    expect(state().sync.pendingWrites).toBe(0);
  });

  it('écrit une suppression et applique les instantanés distants', async () => {
    storage.emitEmpty();
    storage.autoResolve = true;
    const boardId = actions.createBoard({ title: 'B' })!;
    const listId = actions.createList(boardId, 'L')!;
    const cardId = actions.createCard({ listId, title: 'C' })!;
    await tick();
    actions.deleteCard(cardId);
    await tick();
    expect(storage.writes.some((w) => w.kind === 'remove' && w.id === cardId)).toBe(true);
    const remote = { ...state().boards[boardId]!, title: 'Renommé ailleurs' };
    storage.emit('boards', [remote]);
    expect(state().boards[boardId]?.title).toBe('Renommé ailleurs');
  });

  it('n’écrase pas une modification locale en attente avec un instantané distant', async () => {
    storage.emitEmpty();
    storage.autoResolve = true;
    const boardId = actions.createBoard({ title: 'B' })!;
    const listId = actions.createList(boardId, 'L')!;
    const cardId = actions.createCard({ listId, title: 'Original' })!;
    await tick();
    const stale: Card = { ...state().cards[cardId]! };
    actions.updateCard(cardId, { title: 'Édition locale' });
    storage.emit('cards', [stale]); // instantané antérieur à l'édition, arrivé pendant le regroupement
    expect(state().cards[cardId]?.title).toBe('Édition locale');
    storage.emit('cards', []); // même une suppression distante n'efface pas l'édition en attente
    expect(state().cards[cardId]?.title).toBe('Édition locale');
    await tick();
    const last = storage.writes.filter((w) => w.id === cardId).at(-1);
    expect((last?.body as Card).title).toBe('Édition locale');
    // Une fois écrite, un nouvel instantané distant s'applique normalement.
    storage.emit('cards', [{ ...stale, title: 'Plus récent' }]);
    expect(state().cards[cardId]?.title).toBe('Plus récent');
  });

  it('en cas de refus, revient à la dernière version connue et prévient', async () => {
    storage.emitEmpty();
    const boardId = actions.createBoard({ title: 'B' })!;
    await tick();
    const board = state().boards[boardId]!;
    storage.emit('boards', [board]);
    storage.resolveAll();
    await tick(0);
    actions.updateBoard(boardId, { title: 'Refusé' });
    await tick();
    storage.rejectNext(new StorageError('denied', 'non'));
    await tick(0);
    expect(state().boards[boardId]?.title).toBe('B');
    expect(state().sync.readOnly).toBe(true);
    expect(toastStore.getState().items.at(-1)?.tone).toBe('error');
  });

  it('réessaie une écriture « indisponible »', async () => {
    storage.emitEmpty();
    actions.createBoard({ title: 'B' });
    await tick();
    const count = storage.writes.filter((w) => w.collection === 'boards').length;
    const idx = storage.writes.findIndex((w) => w.collection === 'boards');
    storage.writes[idx]?.done.reject(new StorageError('unavailable', 'x'));
    await tick(6000);
    expect(storage.writes.filter((w) => w.collection === 'boards').length).toBe(count + 1);
  });

  it('n’écrit pas les préférences avant une lecture confirmée, puis rejoue les changements', async () => {
    for (const c of ['boards', 'lists', 'cards', 'activity', 'files'] as const) storage.emit(c, []);
    storage.autoResolve = true;
    actions.setTheme('dark');
    await tick(2000);
    expect(storage.writes.filter((w) => w.kind === 'prefs')).toEqual([]);
    storage.emitPrefs({ ...DEFAULT_PREFS, starredBoardIds: ['dejaFavori1'] }, true); // cache : pas une preuve
    await tick(2000);
    expect(storage.writes.filter((w) => w.kind === 'prefs')).toEqual([]);
    storage.emitPrefs({ ...DEFAULT_PREFS, starredBoardIds: ['dejaFavori1'] }, false);
    expect(state().prefs.theme).toBe('dark');
    expect(state().prefs.starredBoardIds).toEqual(['dejaFavori1']);
    await tick();
    const saved = storage.writes.filter((w) => w.kind === 'prefs');
    expect(saved).toHaveLength(1);
    expect(saved[0]?.body).toMatchObject({ theme: 'dark', starredBoardIds: ['dejaFavori1'] });
  });

  it('l’annulation par toast est elle aussi synchronisée', async () => {
    storage.emitEmpty();
    storage.autoResolve = true;
    const boardId: ID = actions.createBoard({ title: 'B' })!;
    const listId = actions.createList(boardId, 'L')!;
    const cardId = actions.createCard({ listId, title: 'C' })!;
    actions.archiveCard(cardId);
    await tick();
    expect(state().cards[cardId]?.archived).toBe(true);
    toastStore.getState().items.at(-1)?.action?.onClick();
    expect(state().cards[cardId]?.archived).toBe(false);
    await tick();
    const last = storage.writes.filter((w) => w.id === cardId).at(-1);
    expect((last?.body as Card).archived).toBe(false);
  });
});
