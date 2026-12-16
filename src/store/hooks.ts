import { useMemo } from 'react';
import {
  selectArchivedCards,
  selectArchivedLists,
  selectBoard,
  selectBoardCards,
  selectBoardLists,
  selectBoardView,
  selectCan,
  selectCanCreateBoard,
  selectCard,
  selectClosedBoards,
  selectFilter,
  selectFilterCount,
  selectFilteredBoardCards,
  selectFilteredListCards,
  selectIsStarred,
  selectLinkedCards,
  selectList,
  selectListCards,
  selectMyCards,
  selectMyRole,
  selectOpenBoards,
  selectRecentBoards,
  selectStarredBoards,
  selectTemplateCards,
} from './selectors';
import {
  selectAttachmentUrl,
  selectBoardActivity,
  selectCardActivity,
  selectCoverImageUrl,
  searchAll,
  type SearchResults,
} from './selectorsExtra';
import type { SyncState } from './state';
import { useStore } from './store';
import type { Activity, Attachment, BackgroundMotion, Board, BoardRole, BoardViewKind, Card, CardFilter, ID, List, Member, Permission, UserPrefs } from '@/types';

/**
 * Raccourcis de lecture (tous mémoïsés : références stables). Pour tout autre besoin :
 * `useStore((s) => selecteur(s, …))` avec un sélecteur de `selectors.ts`.
 */

// ------------------------------------------------------------------------------ tableaux
/** Tableau visible par id (`undefined` : inexistant OU privé et non membre). */
export const useBoard = (boardId: ID | undefined): Board | undefined => useStore((s) => selectBoard(s, boardId));
export const useOpenBoards = (): readonly Board[] => useStore(selectOpenBoards);
export const useClosedBoards = (): readonly Board[] => useStore(selectClosedBoards);
export const useStarredBoards = (): readonly Board[] => useStore(selectStarredBoards);
export const useRecentBoards = (): readonly Board[] => useStore(selectRecentBoards);
export const useIsStarred = (boardId: ID): boolean => useStore((s) => selectIsStarred(s, boardId));
export const useBoardView = (boardId: ID): BoardViewKind => useStore((s) => selectBoardView(s, boardId));
export const useCanCreateBoard = (): boolean => useStore(selectCanCreateBoard);

// -------------------------------------------------------------------------------- listes
/** Liste repliée pour l'utilisateur courant (préférence privée `prefs.collapsedListIds`). */
export const useListCollapsed = (listId: ID): boolean => useStore((s) => s.prefs.collapsedListIds.includes(listId));
export const useList = (listId: ID | undefined): List | undefined => useStore((s) => selectList(s, listId));
/** Listes visibles (non archivées) d'un tableau, triées. */
export const useBoardLists = (boardId: ID): readonly List[] => useStore((s) => selectBoardLists(s, boardId));
export const useArchivedLists = (boardId: ID): readonly List[] => useStore((s) => selectArchivedLists(s, boardId));

// -------------------------------------------------------------------------------- cartes
export const useCard = (cardId: ID | undefined): Card | undefined => useStore((s) => selectCard(s, cardId));
/** Cartes visibles d'une liste ; `filtered` (défaut) applique le filtre du tableau. */
export const useListCards = (listId: ID, filtered = true): readonly Card[] =>
  useStore((s) => (filtered ? selectFilteredListCards(s, listId) : selectListCards(s, listId)));
/** Cartes visibles d'un tableau, liste par liste ; `filtered` (défaut) applique le filtre. */
export const useBoardCards = (boardId: ID, filtered = true): readonly Card[] =>
  useStore((s) => (filtered ? selectFilteredBoardCards(s, boardId) : selectBoardCards(s, boardId)));
export const useArchivedCards = (boardId: ID): readonly Card[] => useStore((s) => selectArchivedCards(s, boardId));
export const useTemplateCards = (boardId: ID): readonly Card[] => useStore((s) => selectTemplateCards(s, boardId));
/** « Cartes liées », visibles des deux côtés. */
export const useLinkedCards = (cardId: ID): readonly Card[] => useStore((s) => selectLinkedCards(s, cardId));
/** Cartes assignées à l'utilisateur courant (raccourci `q`). */
export const useMyCards = (): readonly Card[] => useStore(selectMyCards);
export const useAttachmentUrl = (attachment: Attachment): string | undefined => useStore((s) => selectAttachmentUrl(s, attachment));
export const useCoverImageUrl = (card: Card | undefined): string | undefined => useStore((s) => selectCoverImageUrl(s, card));

// ------------------------------------------------------------------------ filtres, activité
export const useFilter = (boardId: ID): CardFilter => useStore((s) => selectFilter(s, boardId));
export const useFilterCount = (boardId: ID): { matching: number; total: number } => useStore((s) => selectFilterCount(s, boardId));
export const useBoardActivity = (boardId: ID): readonly Activity[] => useStore((s) => selectBoardActivity(s, boardId));
export const useCardActivity = (cardId: ID): readonly Activity[] => useStore((s) => selectCardActivity(s, cardId));

/** Recherche globale (SPEC §5.6), recalculée seulement quand la requête ou les données changent. */
export function useSearch(query: string, limit = 20): SearchResults {
  const boards = useStore((s) => s.boards);
  const lists = useStore((s) => s.lists);
  const cards = useStore((s) => s.cards);
  const me = useStore((s) => s.me);
  return useMemo(() => searchAll({ ...useStore.getState(), boards, lists, cards, me }, query, limit), [boards, lists, cards, me, query, limit]);
}

// ------------------------------------------------------------------------- utilisateur
/** L'utilisateur courant (`id === ''` s'il n'a pas d'identité). */
export const useMe = (): Member => useStore((s) => s.me);
export const usePrefs = (): UserPrefs => useStore((s) => s.prefs);
/**
 * Préférence « Animations des fonds » (SPEC §12). Combiner avec `prefers-reduced-motion` via
 * `effectiveBackgroundMotion(pref, systemReduced)` (`lib/backgrounds`).
 */
export const useBackgroundMotion = (): BackgroundMotion => useStore((s) => s.prefs.backgroundMotion);
export const useSync = (): SyncState => useStore((s) => s.sync);
/** `true` quand les données partagées ne sont pas modifiables (masquer ou désactiver les contrôles). */
export const useReadOnly = (): boolean => useStore((s) => s.sync.readOnly);

// -------------------------------------------------------------------------------- droits
/**
 * Droits de l'utilisateur courant sur un tableau (SPEC §5.7). À utiliser pour MASQUER ou
 * DÉSACTIVER les contrôles ; les actions revérifient de toute façon (refus = no-op + toast).
 * @example const canEdit = useCan(boardId, 'card.edit');
 */
export const useCan = (boardId: ID | undefined, permission: Permission): boolean => useStore((s) => selectCan(s, boardId, permission));
export const useMyRole = (boardId: ID | undefined): BoardRole | undefined => useStore((s) => selectMyRole(s, boardId));

/**
 * Point de vérité unique des droits, hors React (gestionnaires d'événements, raccourcis).
 * C'est la même règle que celle appliquée par chaque action du store.
 */
export function can(boardId: ID | undefined, permission: Permission): boolean {
  return selectCan(useStore.getState(), boardId, permission);
}
