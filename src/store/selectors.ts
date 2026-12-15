/**
 * Sélecteurs. Tous sont de la forme `(state, …args)` et **mémoïsés** : tant que les données
 * utiles n'ont pas changé, ils renvoient la même référence — on peut donc les passer tels
 * quels à `useStore` : `useStore((s) => selectListCards(s, listId))`.
 */
import type { AppState } from './state';
import { cardMatchesFilter, foldText, isFilterActive } from '@/lib/filters';
import { EMPTY_FILTER } from '@/lib/factories';
import { isSafeHttpsUrl } from '@/lib/markdown';
import { sortByPos } from '@/lib/positions';
import { boardCan, canViewBoard, roleOf } from '@/lib/permissions';
import type { Activity, Attachment, Board, BoardRole, BoardViewKind, Card, CardFilter, ID, List, Permission } from '@/types';

const EMPTY: readonly never[] = Object.freeze([]);

function sameItems<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Mémoïse `compute(...deps)` sur l'identité des dépendances (une entrée). */
function memo<D extends unknown[], R>(compute: (...deps: D) => R): (...deps: D) => R {
  let last: { deps: D; value: R } | null = null;
  return (...deps) => {
    if (last && sameItems(last.deps, deps)) return last.value;
    const value = compute(...deps);
    last = { deps, value };
    return value;
  };
}

/**
 * Sélecteur à clé : une entrée de cache par `key`. Si le nouveau résultat contient les mêmes
 * éléments que le précédent, l'ancien tableau est renvoyé (pas de rendu inutile).
 */
function keyed<D extends unknown[], T>(
  deps: (s: AppState, key: string) => D,
  compute: (s: AppState, key: string) => readonly T[],
): (s: AppState, key: string) => readonly T[] {
  const cache = new Map<string, { deps: D; value: readonly T[] }>();
  return (s, key) => {
    const d = deps(s, key);
    const hit = cache.get(key);
    if (hit && sameItems(hit.deps, d)) return hit.value;
    const computed = compute(s, key);
    const value = hit && sameItems(hit.value, computed) ? hit.value : computed.length === 0 ? (EMPTY as readonly T[]) : computed;
    cache.set(key, { deps: d, value });
    return value;
  };
}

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

const byTitle = (a: Board, b: Board): number => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base', numeric: true });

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
  return board !== undefined && !s.sync.readOnly && boardCan(board, s.me.id, permission);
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

export const selectList = (s: AppState, listId: ID | undefined): List | undefined => (listId ? s.lists[listId] : undefined);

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

export const selectCard = (s: AppState, cardId: ID | undefined): Card | undefined => (cardId ? s.cards[cardId] : undefined);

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

/** Compteur du filtre : cartes correspondantes / cartes visibles. */
export function selectFilterCount(s: AppState, boardId: ID): { matching: number; total: number } {
  return counts(selectFilteredBoardCards(s, boardId), selectBoardCards(s, boardId));
}
const counts = memo((matching: readonly Card[], total: readonly Card[]) => ({ matching: matching.length, total: total.length }));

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

/** Cartes liées à une carte (« Cartes liées », des deux côtés), cartes supprimées ignorées. */
export const selectLinkedCards = keyed(
  (s, cardId) => [s.cards[cardId]?.linkedCardIds, s.cards],
  (s, cardId) => (s.cards[cardId]?.linkedCardIds ?? EMPTY).map((id) => s.cards[id]).filter((c): c is Card => c !== undefined),
);

// ------------------------------------------------------------------------------ activité

const activityIndex = memo((activity: AppState['activity']) => {
  const byBoard = new Map<ID, Activity[]>();
  const byCard = new Map<ID, Activity[]>();
  const sorted = Object.values(activity).sort((a, b) => b.at.localeCompare(a.at));
  for (const a of sorted) {
    const board = byBoard.get(a.boardId);
    if (board) board.push(a);
    else byBoard.set(a.boardId, [a]);
    if (!a.cardId) continue;
    const card = byCard.get(a.cardId);
    if (card) card.push(a);
    else byCard.set(a.cardId, [a]);
  }
  return { byBoard, byCard };
});

/** Journal d'un tableau, du plus récent au plus ancien. */
export const selectBoardActivity = keyed(
  (s) => [s.activity],
  (s, boardId) => activityIndex(s.activity).byBoard.get(boardId) ?? EMPTY,
);

/** Journal d'une carte, du plus récent au plus ancien. */
export const selectCardActivity = keyed(
  (s) => [s.activity],
  (s, cardId) => activityIndex(s.activity).byCard.get(cardId) ?? EMPTY,
);

// ------------------------------------------------------------------------- pièces jointes

/**
 * URL affichable d'une pièce jointe : data: URL du fichier (collection `files`) ou lien
 * `https://`. `undefined` si le contenu est absent ou le lien non sûr.
 */
export function selectAttachmentUrl(s: AppState, attachment: Attachment): string | undefined {
  if (attachment.kind === 'file') return s.files[attachment.id]?.dataUrl;
  if (attachment.kind === 'link') return isSafeHttpsUrl(attachment.url) ? attachment.url : undefined;
  return undefined;
}

/** data: URL de l'image de couverture d'une carte, si sa couverture est une image jointe. */
export function selectCoverImageUrl(s: AppState, card: Card | undefined): string | undefined {
  if (card?.cover?.kind !== 'image') return undefined;
  const att = card.attachments.find((a) => a.id === card.cover?.value);
  return att?.mime?.startsWith('image/') ? s.files[att.id]?.dataUrl : undefined;
}

// ----------------------------------------------------------------------------- recherche

export interface SearchResults {
  boards: Board[];
  cards: Card[];
}

/**
 * Recherche globale (SPEC §5.6) : tableaux par titre, cartes par titre puis description.
 * Insensible à la casse et aux accents ; tous les mots doivent être présents.
 */
export function searchAll(s: AppState, query: string, limit = 20): SearchResults {
  const words = foldText(query.trim()).split(/\s+/).filter(Boolean);
  if (words.length === 0) return { boards: [], cards: [] };
  const has = (text: string): boolean => {
    const folded = foldText(text);
    return words.every((w) => folded.includes(w));
  };
  const visible = (boardId: ID): boolean => selectBoard(s, boardId) !== undefined;
  const boards = Object.values(s.boards).filter((b) => visible(b.id) && has(b.title)).sort(byTitle).slice(0, limit);
  const inTitle: Card[] = [];
  const inBody: Card[] = [];
  for (const card of Object.values(s.cards)) {
    if (card.archived || s.lists[card.listId]?.archived || s.boards[card.boardId]?.closed || !visible(card.boardId)) continue;
    if (has(card.title)) inTitle.push(card);
    else if (has(`${card.title}\n${card.description}`)) inBody.push(card);
  }
  const recent = (a: Card, b: Card): number => b.updatedAt.localeCompare(a.updatedAt);
  return { boards, cards: [...inTitle.sort(recent), ...inBody.sort(recent)].slice(0, limit) };
}

// ------------------------------------------------------------------------------- dérivés

/** Progression des checklists d'une carte. */
export function checklistProgress(card: Pick<Card, 'checklists'>): { done: number; total: number; percent: number } {
  let done = 0;
  let total = 0;
  for (const cl of card.checklists) {
    total += cl.items.length;
    done += cl.items.filter((i) => i.done).length;
  }
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}
