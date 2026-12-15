/**
 * Sélecteurs. Tous sont de la forme `(state, …args)` et **mémoïsés** : tant que les données
 * utiles n'ont pas changé, ils renvoient la même référence — on peut donc les passer tels
 * quels à `useStore` : `useStore((s) => selectListCards(s, listId))`.
 */
import { EMPTY, keyed, memo } from './memo';
import type { AppState } from './state';
import { cardMatchesFilter, isFilterActive } from '@/lib/filters';
import { EMPTY_FILTER } from '@/lib/factories';
import { sortByPos } from '@/lib/positions';
import { boardAllows, canViewBoard, roleOf } from '@/lib/permissions';
import type { Board, BoardRole, BoardViewKind, Card, CardFilter, ID, List, Permission } from '@/types';

// --------------------------------------------------------------------------------- index

interface CardIndex {
  /** Cartes non archivées par liste, triées. */
  byList: Map<ID, Card[]>;
  /** Cartes archivées par tableau, de la plus récemment modifiée à la plus ancienne. */
  archivedByBoard: Map<ID, Card[]>;
}

const cardIndex = memo((cards: AppState['cards']): CardIndex => {
  const byList = new Map<ID, Card[]>();
  const archivedByBoard = new Map<ID, Card[]>();
  for (const card of Object.values(cards)) {
    const [map, key] = card.archived ? [archivedByBoard, card.boardId] : [byList, card.listId];
    const bucket = map.get(key);
    if (bucket) bucket.push(card);
    else map.set(key, [card]);
  }
  for (const bucket of byList.values()) bucket.sort((a, b) => a.pos - b.pos);
  for (const bucket of archivedByBoard.values()) bucket.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { byList, archivedByBoard };
});

const listIndex = memo((lists: AppState['lists']): Map<ID, List[]> => {
  const byBoard = new Map<ID, List[]>();
  for (const list of Object.values(lists)) {
    const bucket = byBoard.get(list.boardId);
    if (bucket) bucket.push(list);
    else byBoard.set(list.boardId, [list]);
  }
  for (const [key, bucket] of byBoard) byBoard.set(key, sortByPos(bucket));
  return byBoard;
});

// ------------------------------------------------------------------------------ tableaux

export const byTitle = (a: Board, b: Board): number => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base', numeric: true });

/** Tableaux que l'utilisateur a le droit de voir (un tableau `private` est réservé à ses membres). */
const boardGroups = memo((boards: AppState['boards'], me: string) => {
  const all = Object.values(boards)
    .filter((b) => canViewBoard(b, me))
    .sort(byTitle);
  return { open: all.filter((b) => !b.closed), closed: all.filter((b) => b.closed) };
});

/**
 * Un tableau par id — `undefined` s'il n'existe pas OU si l'utilisateur n'a pas le droit de le
 * voir (tableau privé dont il n'est pas membre) : l'interface traite les deux cas pareil.
 */
export function selectBoard(s: AppState, boardId: ID | undefined): Board | undefined {
  const board = boardId ? s.boards[boardId] : undefined;
  return board && canViewBoard(board, s.me.id) ? board : undefined;
}
/** Tableaux ouverts visibles, par ordre alphabétique. */
export const selectOpenBoards = (s: AppState): readonly Board[] => boardGroups(s.boards, s.me.id).open;
export const selectClosedBoards = (s: AppState): readonly Board[] => boardGroups(s.boards, s.me.id).closed;

const visibleOpen = (boards: AppState['boards'], ids: readonly ID[], me: string): readonly Board[] =>
  ids.map((id) => boards[id]).filter((b): b is Board => b !== undefined && !b.closed && canViewBoard(b, me));
const pickBoards = memo(visibleOpen);
const pickRecent = memo(visibleOpen);
/** Favoris ouverts, dans l'ordre d'ajout. */
export const selectStarredBoards = (s: AppState): readonly Board[] => pickBoards(s.boards, s.prefs.starredBoardIds, s.me.id);
/** Récemment consultés, du plus récent au plus ancien. */
export const selectRecentBoards = (s: AppState): readonly Board[] => pickRecent(s.boards, s.prefs.recentBoardIds, s.me.id);

// --------------------------------------------------------------------------------- droits

/**
 * Point de vérité des droits (SPEC §5.7) : l'utilisateur courant détient-il `permission` sur
 * ce tableau ? Faux aussi quand la page est en lecture seule ou le tableau inconnu.
 * Dans un composant : `useCan(boardId, 'card.edit')`. Hors React : `can(boardId, …)`.
 */
export function selectCan(s: AppState, boardId: ID | undefined, permission: Permission): boolean {
  const board = boardId ? s.boards[boardId] : undefined;
  return board !== undefined && !s.sync.readOnly && boardAllows(board, s.me.id, permission);
}

/** Rôle de l'utilisateur courant sur le tableau ; `undefined` s'il n'en est pas membre. */
export function selectMyRole(s: AppState, boardId: ID | undefined): BoardRole | undefined {
  const board = boardId ? s.boards[boardId] : undefined;
  return board ? roleOf(board, s.me.id) : undefined;
}

/** Peut-il créer un tableau ? (identité requise, page modifiable) */
export const selectCanCreateBoard = (s: AppState): boolean => s.me.id !== '' && !s.sync.readOnly;
export const selectIsStarred = (s: AppState, boardId: ID): boolean => s.prefs.starredBoardIds.includes(boardId);
export const selectBoardView = (s: AppState, boardId: ID): BoardViewKind => s.prefs.boardViews[boardId] ?? 'board';

// -------------------------------------------------------------------------------- listes

/** Une liste par id — `undefined` si elle n'existe pas ou si son tableau n'est pas visible. */
export function selectList(s: AppState, listId: ID | undefined): List | undefined {
  const list = listId ? s.lists[listId] : undefined;
  return list && selectBoard(s, list.boardId) ? list : undefined;
}

/** Listes visibles (non archivées) d'un tableau, triées. */
export const selectBoardLists = keyed(
  (s) => [s.lists],
  (s, boardId) => (listIndex(s.lists).get(boardId) ?? EMPTY).filter((l) => !l.archived),
);

export const selectArchivedLists = keyed(
  (s) => [s.lists],
  (s, boardId) => (listIndex(s.lists).get(boardId) ?? EMPTY).filter((l) => l.archived),
);

// -------------------------------------------------------------------------------- cartes

/** Une carte par id — `undefined` si elle n'existe pas ou si son tableau n'est pas visible. */
export function selectCard(s: AppState, cardId: ID | undefined): Card | undefined {
  const card = cardId ? s.cards[cardId] : undefined;
  return card && selectBoard(s, card.boardId) ? card : undefined;
}

/** Filtre du tableau (référence stable ; `EMPTY_FILTER` si aucun). */
export const selectFilter = (s: AppState, boardId: ID): CardFilter => s.filters[boardId] ?? EMPTY_FILTER;
export const selectIsFiltering = (s: AppState, boardId: ID): boolean => isFilterActive(selectFilter(s, boardId));

/** Cartes visibles (non archivées) d'une liste, triées, SANS filtre. */
export const selectListCards = keyed(
  (s) => [s.cards],
  (s, listId) => cardIndex(s.cards).byList.get(listId) ?? EMPTY,
);

/** Cartes d'une liste qui passent le filtre du tableau (toutes si aucun filtre). */
export const selectFilteredListCards = keyed(
  (s, listId) => {
    const boardId = s.lists[listId]?.boardId ?? '';
    return [s.cards, s.filters[boardId], s.boards[boardId]?.labels];
  },
  (s, listId) => {
    const all = selectListCards(s, listId);
    const list = s.lists[listId];
    if (!list) return all;
    const filter = selectFilter(s, list.boardId);
    if (!isFilterActive(filter)) return all;
    const board = s.boards[list.boardId];
    const now = new Date();
    return all.filter((c) => cardMatchesFilter(c, filter, { ...(board ? { board } : {}), now }));
  },
);

/** Toutes les cartes visibles d'un tableau (listes non archivées), liste par liste, SANS filtre. */
export const selectBoardCards = keyed(
  (s) => [s.cards, s.lists],
  (s, boardId) => selectBoardLists(s, boardId).flatMap((l) => selectListCards(s, l.id)),
);

/** Cartes visibles d'un tableau qui passent son filtre (vues Table et Calendrier). */
export const selectFilteredBoardCards = keyed(
  (s, boardId) => [s.cards, s.lists, s.filters[boardId], s.boards[boardId]?.labels],
  (s, boardId) => selectBoardLists(s, boardId).flatMap((l) => selectFilteredListCards(s, l.id)),
);

const filterCounts = new Map<ID, { matching: number; total: number }>();

/** Compteur du filtre : cartes correspondantes / cartes visibles (objet stable tant que les nombres ne changent pas). */
export function selectFilterCount(s: AppState, boardId: ID): { matching: number; total: number } {
  const matching = selectFilteredBoardCards(s, boardId).length;
  const total = selectBoardCards(s, boardId).length;
  const hit = filterCounts.get(boardId);
  if (hit?.matching === matching && hit.total === total) return hit;
  const value = { matching, total };
  filterCounts.set(boardId, value);
  return value;
}

/** Cartes archivées d'un tableau (menu « Éléments archivés »), récentes d'abord. */
export const selectArchivedCards = keyed(
  (s) => [s.cards],
  (s, boardId) => cardIndex(s.cards).archivedByBoard.get(boardId) ?? EMPTY,
);

/** Cartes modèles d'un tableau. */
export const selectTemplateCards = keyed(
  (s) => [s.cards, s.lists],
  (s, boardId) => selectBoardCards(s, boardId).filter((c) => c.isTemplate),
);

/**
 * Cartes liées à une carte (« Cartes liées », des deux côtés), cartes supprimées ignorées. Une
 * carte d'un tableau privé dont on n'est pas membre n'apparaît jamais (SPEC §5.7).
 */
export const selectLinkedCards = keyed(
  (s, cardId) => [s.cards[cardId]?.linkedCardIds, s.cards, s.boards, s.me.id],
  (s, cardId) => (s.cards[cardId]?.linkedCardIds ?? EMPTY).map((id) => selectCard(s, id)).filter((c): c is Card => c !== undefined),
);

/**
 * Cartes visibles assignées à l'utilisateur courant, tous tableaux ouverts confondus
 * (raccourci `q`, « Mes cartes »), échéance la plus proche d'abord.
 */
const myCards = memo((cards: AppState['cards'], lists: AppState['lists'], boards: AppState['boards'], me: string): readonly Card[] => {
  if (!me) return EMPTY;
  const mine = Object.values(cards).filter((c) => {
    const board = boards[c.boardId];
    return (
      c.memberIds.includes(me) && !c.archived && !lists[c.listId]?.archived && board !== undefined && !board.closed && canViewBoard(board, me)
    );
  });
  return mine.sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.title.localeCompare(b.title, 'fr'));
});
export const selectMyCards = (s: AppState): readonly Card[] => myCards(s.cards, s.lists, s.boards, s.me.id);
