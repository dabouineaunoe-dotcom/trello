import { DEFAULT_PREFS } from '@/lib/factories';
import { actions } from '@/store/actions';
import { resetStoreForTests, useStore } from '@/store/store';
import type { ID, Member } from '@/types';

export const ME = 'aliceAAAAAAA';
export const BOB = 'bobBBBBBBBBB';
export const CAROL = 'carolCCCCCCC';

export function member(id: string, name = id): Member {
  return { id, name, color: '#6d5cf0', isMe: true };
}

/**
 * Store vide, utilisateur courant `id`. Le suivi automatique v2 (`prefs.autoWatch`) est
 * DÉSACTIVÉ par défaut dans les tests (comportement v1 attendu par les tests existants) :
 * `resetAs(id, { autoWatch: true })` pour l'activer.
 */
export function resetAs(id: string = ME, options: { autoWatch?: boolean } = {}): void {
  resetStoreForTests({ me: member(id), prefs: { ...DEFAULT_PREFS, autoWatch: options.autoWatch ?? false } });
}

/** Change d'utilisateur sans toucher aux données. */
export function switchUser(id: string): void {
  useStore.setState({ me: member(id) });
}

export interface Fixture {
  boardId: ID;
  todo: ID;
  doing: ID;
  done: ID;
}

/** Un tableau « Projet » avec trois listes, créé par l'utilisateur courant. */
export function boardWithLists(title = 'Projet'): Fixture {
  const boardId = actions.createBoard({ title }) as ID;
  const todo = actions.createList(boardId, 'À faire') as ID;
  const doing = actions.createList(boardId, 'En cours') as ID;
  const done = actions.createList(boardId, 'Terminé') as ID;
  return { boardId, todo, doing, done };
}

export function titles(cards: readonly { title: string }[]): string[] {
  return cards.map((c) => c.title);
}

export const state = () => useStore.getState();
