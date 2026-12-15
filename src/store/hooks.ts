import {
  selectBoard,
  selectBoardLists,
  selectCan,
  selectCard,
  selectFilter,
  selectFilteredListCards,
  selectList,
  selectListCards,
} from './selectors';
import type { SyncState } from './state';
import { useStore } from './store';
import type { Board, Card, CardFilter, ID, List, Member, Permission, UserPrefs } from '@/types';

/** Raccourcis de lecture. Pour tout autre besoin : `useStore((s) => selecteur(s, …))`. */

export const useBoard = (boardId: ID | undefined): Board | undefined => useStore((s) => selectBoard(s, boardId));
export const useList = (listId: ID | undefined): List | undefined => useStore((s) => selectList(s, listId));
export const useCard = (cardId: ID | undefined): Card | undefined => useStore((s) => selectCard(s, cardId));
/** Listes visibles d'un tableau, triées. */
export const useBoardLists = (boardId: ID): readonly List[] => useStore((s) => selectBoardLists(s, boardId));
/** Cartes visibles d'une liste ; `filtered` (défaut) applique le filtre du tableau. */
export const useListCards = (listId: ID, filtered = true): readonly Card[] =>
  useStore((s) => (filtered ? selectFilteredListCards(s, listId) : selectListCards(s, listId)));
export const useFilter = (boardId: ID): CardFilter => useStore((s) => selectFilter(s, boardId));
/** L'utilisateur courant (`id === ''` s'il n'a pas d'identité). */
export const useMe = (): Member => useStore((s) => s.me);
export const usePrefs = (): UserPrefs => useStore((s) => s.prefs);
export const useSync = (): SyncState => useStore((s) => s.sync);
/** `true` quand les données partagées ne sont pas modifiables (masquer ou désactiver les contrôles). */
export const useReadOnly = (): boolean => useStore((s) => s.sync.readOnly);

/**
 * Droits de l'utilisateur courant sur un tableau (SPEC §5.7). À utiliser pour MASQUER ou
 * DÉSACTIVER les contrôles ; les actions revérifient de toute façon (refus = toast).
 * @example const canEdit = useCan(boardId, 'card.edit');
 */
export const useCan = (boardId: ID | undefined, permission: Permission): boolean =>
  useStore((s) => selectCan(s, boardId, permission));

/** Même vérification hors React (gestionnaires d'événements, raccourcis clavier). */
export function can(boardId: ID | undefined, permission: Permission): boolean {
  return selectCan(useStore.getState(), boardId, permission);
}
