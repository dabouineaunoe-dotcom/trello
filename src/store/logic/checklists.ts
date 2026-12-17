import type { Ctx, Data } from '../state';
import { linkCards } from './attachments';
import { createCard } from './cards';
import { allowCard, log, moveInArray, touchCard } from './helpers';
import { newId } from '@/lib/ids';
import { cardHash, cardLinkOnly } from '@/lib/links';
import { canViewBoard } from '@/lib/permissions';
import type { Card, CheckItem, Checklist, ID, ISO, MemberId } from '@/types';


/** Ajoute une checklist ; `copyFrom` reprend les items (décochés) d'une checklist existante. */
export function addChecklist(
  d: Data,
  ctx: Ctx,
  cardId: ID,
  title: string,
  copyFrom?: { cardId: ID; checklistId: ID },
): ID | null {
  if (!allowCard(d, ctx, cardId)) return null;
  const card = d.cards[cardId];
  if (!card) return null;
  const source = copyFrom ? d.cards[copyFrom.cardId]?.checklists.find((c) => c.id === copyFrom.checklistId) : undefined;
  const checklist: Checklist = {
    id: newId(),
    title: title.trim() || 'Checklist',
    hideCompleted: false,
    items: (source?.items ?? []).map((it) => ({ id: newId(), text: it.text, done: false })),
  };
  card.checklists.push(checklist);
  touchCard(card, ctx);
  log(d, ctx, card.boardId, 'card.checklist.add', { card: card.title, checklist: checklist.title }, cardId);
  return checklist.id;
}

function findChecklist(d: Data, cardId: ID, checklistId: ID): { card: Card; checklist: Checklist } | null {
  const card = d.cards[cardId];
  const checklist = card?.checklists.find((c) => c.id === checklistId);
  return card && checklist ? { card, checklist } : null;
}

export function updateChecklist(
  d: Data,
  ctx: Ctx,
  cardId: ID,
  checklistId: ID,
  patch: { title?: string; hideCompleted?: boolean },
): void {
  if (!allowCard(d, ctx, cardId)) return;
  const found = findChecklist(d, cardId, checklistId);
  if (!found) return;
  if (patch.title?.trim()) found.checklist.title = patch.title.trim();
  if (patch.hideCompleted !== undefined) found.checklist.hideCompleted = patch.hideCompleted;
  touchCard(found.card, ctx);
}

export function deleteChecklist(d: Data, ctx: Ctx, cardId: ID, checklistId: ID): void {
  if (!allowCard(d, ctx, cardId)) return;
  const found = findChecklist(d, cardId, checklistId);
  if (!found) return;
  found.card.checklists = found.card.checklists.filter((c) => c.id !== checklistId);
  touchCard(found.card, ctx);
  log(d, ctx, found.card.boardId, 'card.checklist.remove', { card: found.card.title, checklist: found.checklist.title }, cardId);
}

export function moveChecklist(d: Data, ctx: Ctx, cardId: ID, checklistId: ID, toIndex: number): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card) return;
  moveInArray(card.checklists, card.checklists.findIndex((c) => c.id === checklistId), toIndex);
  touchCard(card, ctx);
}

/** Vrai si la carte existe et que son tableau est visible de l'utilisateur (sans toast). */
function isVisibleCard(d: Data, ctx: Ctx, id: ID): boolean {
  const target = d.cards[id];
  const board = target ? d.boards[target.boardId] : undefined;
  return Boolean(board && canViewBoard(board, ctx.me));
}

/** Crée le lien bidirectionnel avec la carte représentée par un élément, si elle est visible. */
function linkItemCard(d: Data, ctx: Ctx, cardId: ID, targetId: ID): void {
  if (targetId !== cardId && isVisibleCard(d, ctx, targetId)) linkCards(d, ctx, cardId, targetId);
}

/**
 * Ajoute un élément. Un texte qui n'est qu'un lien de carte Flowboard (`#c-…`, adresse complète
 * ou non) crée un élément-carte (`cardId`) et lie les deux cartes dans les deux sens.
 */
export function addCheckItem(d: Data, ctx: Ctx, cardId: ID, checklistId: ID, text: string, index?: number): ID | null {
  if (!allowCard(d, ctx, cardId)) return null;
  const found = findChecklist(d, cardId, checklistId);
  const clean = text.trim();
  if (!found || !clean) return null;
  const item: CheckItem = { id: newId(), text: clean, done: false };
  const linked = cardLinkOnly(clean);
  if (linked) item.cardId = linked;
  found.checklist.items.splice(index ?? found.checklist.items.length, 0, item);
  touchCard(found.card, ctx);
  if (linked) linkItemCard(d, ctx, cardId, linked);
  return item.id;
}

/**
 * « Lier une carte » depuis une checklist : ajoute un élément-carte vers `targetCardId` (carte
 * visible, différente de la carte courante) et le lien bidirectionnel.
 */
export function addCardCheckItem(d: Data, ctx: Ctx, cardId: ID, checklistId: ID, targetCardId: ID, index?: number): ID | null {
  if (targetCardId === cardId || !isVisibleCard(d, ctx, targetCardId)) return null;
  return addCheckItem(d, ctx, cardId, checklistId, cardHash(targetCardId), index);
}

export interface CheckItemPatch {
  text?: string;
  done?: boolean;
  /** `null` = retirer. */
  due?: ISO | null;
  memberId?: MemberId | null;
}

function findItem(card: Card, itemId: ID): { checklist: Checklist; item: CheckItem; index: number } | null {
  for (const checklist of card.checklists) {
    const index = checklist.items.findIndex((i) => i.id === itemId);
    if (index !== -1) return { checklist, item: checklist.items[index] as CheckItem, index };
  }
  return null;
}

export function updateCheckItem(d: Data, ctx: Ctx, cardId: ID, itemId: ID, patch: CheckItemPatch): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  const found = card ? findItem(card, itemId) : null;
  if (!card || !found) return;
  const { item } = found;
  if (patch.text?.trim()) {
    item.text = patch.text.trim();
    const linked = cardLinkOnly(item.text);
    if (linked && linked !== item.cardId) {
      item.cardId = linked;
      linkItemCard(d, ctx, cardId, linked);
    } else if (!linked && item.cardId && !item.text.includes(`#c-${item.cardId}`)) {
      delete item.cardId;
    }
  }
  if (patch.done !== undefined && patch.done !== item.done) {
    item.done = patch.done;
    const label = (item.cardId && isVisibleCard(d, ctx, item.cardId) ? d.cards[item.cardId]?.title : undefined) ?? item.text;
    log(d, ctx, card.boardId, patch.done ? 'card.checkitem.done' : 'card.checkitem.undone', { card: card.title, item: label }, cardId);
  }
  if (patch.due !== undefined) {
    if (patch.due) item.due = patch.due;
    else delete item.due;
  }
  if (patch.memberId !== undefined) {
    if (patch.memberId) item.memberId = patch.memberId;
    else delete item.memberId;
  }
  touchCard(card, ctx);
}

export function deleteCheckItem(d: Data, ctx: Ctx, cardId: ID, itemId: ID): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  const found = card ? findItem(card, itemId) : null;
  if (!card || !found) return;
  found.checklist.items.splice(found.index, 1);
  touchCard(card, ctx);
}

/** Déplace un item à `toIndex` de la checklist `toChecklistId` (même carte). */
export function moveCheckItem(d: Data, ctx: Ctx, cardId: ID, itemId: ID, toChecklistId: ID, toIndex: number): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  const found = card ? findItem(card, itemId) : null;
  const target = card?.checklists.find((c) => c.id === toChecklistId);
  if (!card || !found || !target) return;
  found.checklist.items.splice(found.index, 1);
  target.items.splice(Math.max(0, Math.min(toIndex, target.items.length)), 0, found.item);
  touchCard(card, ctx);
}

/** Convertit un item en carte, juste sous la carte d'origine ; l'item disparaît. */
export function convertCheckItemToCard(d: Data, ctx: Ctx, cardId: ID, itemId: ID): ID | null {
  if (!allowCard(d, ctx, cardId)) return null;
  const card = d.cards[cardId];
  const found = card ? findItem(card, itemId) : null;
  if (!card || !found) return null;
  const siblings = Object.values(d.cards)
    .filter((c) => c.listId === card.listId && !c.archived)
    .sort((a, b) => a.pos - b.pos);
  const at = siblings.findIndex((c) => c.id === cardId);
  const { item } = found;
  const id = createCard(d, ctx, {
    listId: card.listId,
    title: item.text,
    position: at === -1 ? 'bottom' : at + 1,
    ...(item.due ? { due: item.due } : {}),
    ...(item.memberId ? { memberIds: [item.memberId] } : {}),
  });
  if (id) deleteCheckItem(d, ctx, cardId, itemId);
  return id;
}
