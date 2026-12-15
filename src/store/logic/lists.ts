import type { Ctx, Data } from '../state';
import { removeCard } from './cards';
import { adaptCardToBoard, allow, allowList, cardsOf, cloneCard, insertPosition, listsOf, log } from './helpers';
import { makeList } from '@/lib/factories';
import { newId } from '@/lib/ids';
import { POSITION_STEP } from '@/lib/positions';
import type { Card, ID, LabelColor, List } from '@/types';

/** Crée une liste en bout de tableau, ou à `index` parmi les listes visibles. */
export function createList(d: Data, ctx: Ctx, boardId: ID, title: string, index?: number): ID | null {
  if (!allow(d, ctx, boardId, 'board.edit')) return null;
  const name = title.trim();
  if (!d.boards[boardId] || !name) return null;
  const siblings = listsOf(d, boardId);
  const list = makeList({ boardId, title: name, pos: insertPosition(siblings, index ?? siblings.length) });
  d.lists[list.id] = list;
  log(d, ctx, boardId, 'list.create', { list: name });
  return list.id;
}

export function renameList(d: Data, ctx: Ctx, listId: ID, title: string): void {
  if (!allowList(d, ctx, listId)) return;
  const list = d.lists[listId];
  const name = title.trim();
  if (!list || !name || name === list.title) return;
  log(d, ctx, list.boardId, 'list.rename', { from: list.title, to: name });
  list.title = name;
}

/**
 * Déplace une liste à `index` (parmi les listes visibles, elle-même exclue), éventuellement
 * vers un autre tableau : ses cartes la suivent et leurs étiquettes sont adaptées.
 */
export function moveList(d: Data, ctx: Ctx, listId: ID, target: { index: number; boardId?: ID }): void {
  if (!allowList(d, ctx, listId)) return;
  const list = d.lists[listId];
  if (!list) return;
  const toBoardId = target.boardId ?? list.boardId;
  const toBoard = d.boards[toBoardId];
  if (!toBoard || !allow(d, ctx, toBoardId, 'board.edit')) return;
  const siblings = listsOf(d, toBoardId).filter((l) => l.id !== listId);
  list.pos = insertPosition(siblings, target.index);
  if (toBoardId !== list.boardId) {
    const fromBoard = d.boards[list.boardId];
    for (const card of cardsOf(d, listId, true)) adaptCardToBoard(d, card, fromBoard, toBoard);
    list.boardId = toBoardId;
    log(d, ctx, toBoardId, 'list.move', { list: list.title, from: fromBoard?.title ?? '' });
  }
}

/** Copie une liste (et ses cartes non archivées) juste après l'originale. */
export function copyList(d: Data, ctx: Ctx, listId: ID, title?: string): ID | null {
  if (!allowList(d, ctx, listId)) return null;
  const source = d.lists[listId];
  if (!source) return null;
  const visible = listsOf(d, source.boardId);
  const at = visible.findIndex((l) => l.id === listId);
  const copy: List = {
    ...source,
    id: newId(),
    title: title?.trim() || source.title,
    archived: false,
    pos: insertPosition(visible, at === -1 ? visible.length : at + 1),
  };
  d.lists[copy.id] = copy;
  cardsOf(d, listId).forEach((card, i) => {
    const clone = cloneCard(d, card, ctx);
    clone.listId = copy.id;
    clone.pos = (i + 1) * POSITION_STEP;
    d.cards[clone.id] = clone;
  });
  log(d, ctx, source.boardId, 'list.copy', { list: copy.title });
  return copy.id;
}

export function setListArchived(d: Data, ctx: Ctx, listId: ID, archived: boolean): void {
  if (!allowList(d, ctx, listId)) return;
  const list = d.lists[listId];
  if (!list || list.archived === archived) return;
  list.archived = archived;
  if (!archived) {
    // Restaurée en bout de tableau, pour ne pas bousculer l'ordre actuel.
    const siblings = listsOf(d, list.boardId).filter((l) => l.id !== listId);
    list.pos = insertPosition(siblings, siblings.length);
  }
  log(d, ctx, list.boardId, archived ? 'list.archive' : 'list.restore', { list: list.title });
}

/** Suppression définitive de la liste et de toutes ses cartes. */
export function deleteList(d: Data, ctx: Ctx, listId: ID): void {
  if (!allowList(d, ctx, listId)) return;
  const list = d.lists[listId];
  if (!list) return;
  for (const card of cardsOf(d, listId, true)) removeCard(d, card.id);
  delete d.lists[listId];
  log(d, ctx, list.boardId, 'list.delete', { list: list.title });
}

export function setListCollapsed(d: Data, ctx: Ctx, listId: ID, collapsed: boolean): void {
  if (!allowList(d, ctx, listId)) return;
  const list = d.lists[listId];
  if (list) list.collapsed = collapsed;
}

export function setListColor(d: Data, ctx: Ctx, listId: ID, color: LabelColor | null): void {
  if (!allowList(d, ctx, listId)) return;
  const list = d.lists[listId];
  if (!list) return;
  if (color) list.color = color;
  else delete list.color;
}

export type ListSort = 'createdDesc' | 'createdAsc' | 'due' | 'alpha';

const COMPARATORS: Record<ListSort, (a: Card, b: Card) => number> = {
  createdDesc: (a, b) => b.createdAt.localeCompare(a.createdAt),
  createdAsc: (a, b) => a.createdAt.localeCompare(b.createdAt),
  // Sans échéance en dernier.
  due: (a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'),
  alpha: (a, b) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base', numeric: true }),
};

/** Trie les cartes visibles d'une liste et renumérote leurs positions. */
export function sortList(d: Data, ctx: Ctx, listId: ID, by: ListSort): void {
  if (!allowList(d, ctx, listId)) return;
  const cards = cardsOf(d, listId);
  const sorted = [...cards].sort((a, b) => COMPARATORS[by](a, b) || a.pos - b.pos);
  sorted.forEach((card, i) => {
    const pos = (i + 1) * POSITION_STEP;
    if (card.pos !== pos) card.pos = pos;
  });
}

/** Déplace toutes les cartes visibles d'une liste à la fin d'une autre (même tableau ou non). */
export function moveAllCards(d: Data, ctx: Ctx, fromListId: ID, toListId: ID): void {
  if (!allowList(d, ctx, fromListId, 'card.edit') || !allowList(d, ctx, toListId, 'card.edit')) return;
  const from = d.lists[fromListId];
  const to = d.lists[toListId];
  if (!from || !to || fromListId === toListId) return;
  const toBoard = d.boards[to.boardId];
  if (!toBoard) return;
  const last = cardsOf(d, toListId).at(-1)?.pos ?? 0;
  cardsOf(d, fromListId).forEach((card, i) => {
    adaptCardToBoard(d, card, d.boards[card.boardId], toBoard);
    card.listId = toListId;
    card.pos = last + (i + 1) * POSITION_STEP;
    card.updatedAt = ctx.now;
  });
}

export function archiveAllCards(d: Data, ctx: Ctx, listId: ID): void {
  if (!allowList(d, ctx, listId)) return;
  for (const card of cardsOf(d, listId)) {
    card.archived = true;
    card.updatedAt = ctx.now;
  }
}
