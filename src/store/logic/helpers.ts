import type { Ctx, Data } from '../state';
import { newId } from '@/lib/ids';
import { placeAt, sortByPos } from '@/lib/positions';
import { boardAllows, boardCan, CLOSED_BOARD_MESSAGE, PERMISSION_DENIED_MESSAGE } from '@/lib/permissions';
import type { ActivityType, Board, Card, ID, Label, List, Permission } from '@/types';

/** Refuse l'action en cours : elle doit alors ne rien modifier. */
export function deny(ctx: Ctx, message: string): false {
  ctx.denied = message;
  return false;
}

/**
 * Vérifie que l'utilisateur courant détient `permission` sur le tableau. Tableau inconnu :
 * `false` sans message (no-op silencieux) ; droit manquant : `false` + refus signalé.
 */
export function allow(d: Data, ctx: Ctx, boardId: ID | undefined, permission: Permission): boolean {
  const board = boardId ? d.boards[boardId] : undefined;
  if (!board) return false;
  if (boardAllows(board, ctx.me, permission)) return true;
  return deny(ctx, boardCan(board, ctx.me, permission) ? CLOSED_BOARD_MESSAGE : PERMISSION_DENIED_MESSAGE[permission]);
}

/** `allow` pour une liste (défaut : `board.edit`). */
export function allowList(d: Data, ctx: Ctx, listId: ID | undefined, permission: Permission = 'board.edit'): boolean {
  const list = listId ? d.lists[listId] : undefined;
  return list !== undefined && allow(d, ctx, list.boardId, permission);
}

/** `allow` pour une carte (défaut : `card.edit`). */
export function allowCard(d: Data, ctx: Ctx, cardId: ID | undefined, permission: Permission = 'card.edit'): boolean {
  const card = cardId ? d.cards[cardId] : undefined;
  return card !== undefined && allow(d, ctx, card.boardId, permission);
}

/** Listes d'un tableau, triées. Par défaut sans les archivées. */
export function listsOf(d: Data, boardId: ID, includeArchived = false): List[] {
  return sortByPos(Object.values(d.lists).filter((l) => l.boardId === boardId && (includeArchived || !l.archived)));
}

/** Cartes d'une liste, triées. Par défaut sans les archivées. */
export function cardsOf(d: Data, listId: ID, includeArchived = false): Card[] {
  return sortByPos(Object.values(d.cards).filter((c) => c.listId === listId && (includeArchived || !c.archived)));
}

export function cardsOfBoard(d: Data, boardId: ID): Card[] {
  return Object.values(d.cards).filter((c) => c.boardId === boardId);
}

/**
 * Position d'insertion à `index` parmi `siblings` (triés, sans l'élément déplacé). Si l'écart
 * est épuisé, renumérote la fratrie en place (ce sont des brouillons immer).
 */
export function insertPosition(siblings: { pos: number }[], index: number): number {
  const { pos, rebalanced } = placeAt(
    siblings.map((s) => s.pos),
    index,
  );
  if (rebalanced) {
    siblings.forEach((s, i) => {
      s.pos = rebalanced[i] as number;
    });
  }
  return pos;
}

export function touchCard(card: Card, ctx: Ctx): void {
  card.updatedAt = ctx.now;
}

export function touchBoard(d: Data, boardId: ID, ctx: Ctx): void {
  const board = d.boards[boardId];
  if (board) board.updatedAt = ctx.now;
}

/** Ajoute une entrée au journal du tableau et élague les plus anciennes au-delà du plafond. */
export function log(
  d: Data,
  ctx: Ctx,
  boardId: ID,
  type: ActivityType,
  data: Record<string, string> = {},
  cardId?: ID,
): void {
  const id = newId();
  d.activity[id] = { id, boardId, actorId: ctx.me, type, data, at: ctx.now, ...(cardId ? { cardId } : {}) };
  const mine = Object.values(d.activity).filter((a) => a.boardId === boardId);
  const excess = mine.length - ctx.limits.maxActivityPerBoard;
  if (excess > 0) {
    mine.sort((a, b) => a.at.localeCompare(b.at));
    for (const old of mine.slice(0, excess)) delete d.activity[old.id];
  }
}

export function toggleIn<T>(items: T[], value: T, force?: boolean): boolean {
  const index = items.indexOf(value);
  const want = force ?? index === -1;
  if (want && index === -1) items.push(value);
  if (!want && index !== -1) items.splice(index, 1);
  return want;
}

export function moveInArray<T>(items: T[], from: number, to: number): void {
  if (from < 0 || from >= items.length) return;
  const [item] = items.splice(from, 1);
  items.splice(Math.max(0, Math.min(to, items.length)), 0, item as T);
}

/**
 * Adapte une carte à un autre tableau (déplacement ou copie inter-tableaux) : les étiquettes
 * sont retrouvées par (nom, couleur, nuance) ou créées ; les valeurs de champs personnalisés,
 * propres au tableau d'origine, sont retirées.
 */
export function adaptCardToBoard(d: Data, card: Card, from: Board | undefined, to: Board): void {
  if (from?.id === to.id) return;
  const nextLabelIds: ID[] = [];
  for (const labelId of card.labelIds) {
    const source = from?.labels.find((l) => l.id === labelId);
    if (!source) continue;
    let target = to.labels.find((l) => l.name === source.name && l.color === source.color && l.shade === source.shade);
    if (!target) {
      target = { ...source, id: newId() } satisfies Label;
      to.labels.push(target);
    }
    nextLabelIds.push(target.id);
  }
  card.labelIds = nextLabelIds;
  card.customFieldValues = {};
  card.boardId = to.id;
  for (const att of card.attachments) {
    const blob = att.kind === 'file' ? d.files[att.id] : undefined;
    if (blob) blob.boardId = to.id;
  }
}

/**
 * Copie profonde d'une carte avec des ids neufs partout. Les liens entre cartes ne sont pas
 * repris (la copie n'est liée à rien) ; les fichiers joints sont dupliqués.
 */
export function cloneCard(d: Data, card: Card, ctx: Ctx): Card {
  const attachmentIds = new Map<ID, ID>();
  const clone: Card = {
    ...card,
    id: newId(),
    labelIds: [...card.labelIds],
    memberIds: [...card.memberIds],
    watchers: [],
    linkedCardIds: [],
    customFieldValues: { ...card.customFieldValues },
    checklists: card.checklists.map((cl) => ({ ...cl, id: newId(), items: cl.items.map((it) => ({ ...it, id: newId() })) })),
    attachments: card.attachments
      .filter((a) => a.kind !== 'card')
      .map((a) => {
        const id = newId();
        attachmentIds.set(a.id, id);
        return { ...a, id };
      }),
    comments: card.comments.map((c) => ({ ...c, id: newId() })),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    createdBy: ctx.me,
  };
  delete clone.calendarEventId;
  for (const [from, to] of attachmentIds) {
    const blob = d.files[from];
    if (blob) d.files[to] = { ...blob, id: to, cardId: clone.id };
  }
  if (clone.cover?.kind === 'image') {
    const mapped = attachmentIds.get(clone.cover.value);
    if (mapped) clone.cover = { ...clone.cover, value: mapped };
    else delete clone.cover;
  }
  return clone;
}
