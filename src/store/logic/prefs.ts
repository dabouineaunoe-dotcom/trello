import type { Ctx, Data } from '../state';
import { allowList, cardsOf, insertPosition } from './helpers';
import { makeCard } from '@/lib/factories';
import { newId } from '@/lib/ids';
import { BACKGROUND_MOTIONS } from '@/types';
import type { BackgroundMotion, BoardViewKind, ID, InboxItem, PlannerPrefs, ThemePref } from '@/types';

const MAX_RECENT = 12;

export function setTheme(d: Data, _ctx: Ctx, theme: ThemePref): void {
  d.prefs.theme = theme;
}

export function setSidebarOpen(d: Data, _ctx: Ctx, open: boolean): void {
  d.prefs.sidebarOpen = open;
}

export function toggleStar(d: Data, _ctx: Ctx, boardId: ID, starred?: boolean): void {
  const has = d.prefs.starredBoardIds.includes(boardId);
  const want = starred ?? !has;
  if (want && !has) d.prefs.starredBoardIds.push(boardId);
  if (!want && has) d.prefs.starredBoardIds = d.prefs.starredBoardIds.filter((id) => id !== boardId);
}

/** Place le tableau en tête des « récemment consultés ». Sans effet s'il y est déjà. */
export function visitBoard(d: Data, _ctx: Ctx, boardId: ID): void {
  if (d.prefs.recentBoardIds[0] === boardId) return;
  d.prefs.recentBoardIds = [boardId, ...d.prefs.recentBoardIds.filter((id) => id !== boardId)].slice(0, MAX_RECENT);
}

export function setBoardView(d: Data, _ctx: Ctx, boardId: ID, view: BoardViewKind): void {
  d.prefs.boardViews[boardId] = view;
}

export function setLabelsExpanded(d: Data, _ctx: Ctx, expanded: boolean): void {
  d.prefs.labelsExpanded = expanded;
}

export function updatePlannerPrefs(d: Data, _ctx: Ctx, patch: Partial<PlannerPrefs>): void {
  Object.assign(d.prefs.planner, patch);
}

/**
 * Replie ou déplie une liste pour l'utilisateur courant (préférence privée, jamais soumise aux
 * droits : un observateur peut déplier une liste).
 */
export function setListCollapsed(d: Data, _ctx: Ctx, listId: ID, collapsed: boolean): void {
  const has = d.prefs.collapsedListIds.includes(listId);
  if (collapsed && !has) d.prefs.collapsedListIds.push(listId);
  if (!collapsed && has) d.prefs.collapsedListIds = d.prefs.collapsedListIds.filter((id) => id !== listId);
}

/** Animations des fonds de tableau (SPEC §12) : `on` | `reduced` | `off`. */
export function setBackgroundMotion(d: Data, _ctx: Ctx, motion: BackgroundMotion): void {
  if (!(BACKGROUND_MOTIONS as readonly string[]).includes(motion)) return;
  d.prefs.backgroundMotion = motion;
}

export function setCalendarOverlay(d: Data, _ctx: Ctx, enabled: boolean): void {
  d.prefs.calendarOverlay = enabled;
}

// ---------------------------------------------------------------------- boîte de réception

export function addInboxItem(d: Data, ctx: Ctx, input: { title: string; note?: string; due?: string }): ID | null {
  const title = input.title.trim();
  if (!title) return null;
  const item: InboxItem = { id: newId(), title, createdAt: ctx.now };
  if (input.note) item.note = input.note;
  if (input.due) item.due = input.due;
  d.prefs.inbox.items.unshift(item);
  return item.id;
}

export function updateInboxItem(d: Data, _ctx: Ctx, itemId: ID, patch: Partial<Omit<InboxItem, 'id' | 'createdAt'>>): void {
  const item = d.prefs.inbox.items.find((i) => i.id === itemId);
  if (!item) return;
  if (patch.title?.trim()) item.title = patch.title.trim();
  if (patch.note !== undefined) {
    if (patch.note) item.note = patch.note;
    else delete item.note;
  }
  if ('due' in patch) {
    if (patch.due) item.due = patch.due;
    else delete item.due;
  }
}

export function removeInboxItem(d: Data, _ctx: Ctx, itemId: ID): void {
  d.prefs.inbox.items = d.prefs.inbox.items.filter((i) => i.id !== itemId);
}

/** Transforme une note de la boîte de réception en carte, en bas (ou à `index`) de la liste. */
export function moveInboxItemToList(d: Data, ctx: Ctx, itemId: ID, listId: ID, index?: number): ID | null {
  if (!allowList(d, ctx, listId, 'card.edit')) return null;
  const item = d.prefs.inbox.items.find((i) => i.id === itemId);
  const list = d.lists[listId];
  if (!item || !list) return null;
  const siblings = cardsOf(d, listId);
  const card = makeCard({
    boardId: list.boardId,
    listId,
    title: item.title,
    description: item.note ?? '',
    pos: insertPosition(siblings, index ?? siblings.length),
    createdBy: ctx.me,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    ...(item.due ? { due: item.due } : {}),
  });
  d.cards[card.id] = card;
  removeInboxItem(d, ctx, itemId);
  return card.id;
}
