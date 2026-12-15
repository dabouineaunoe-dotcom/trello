import type { Ctx, Data } from '../state';
import { adaptCardToBoard, allow, allowCard, allowList, cardsOf, cloneCard, deny, insertPosition, log, toggleIn, touchCard } from './helpers';
import { makeCard } from '@/lib/factories';
import { canViewBoard, roleOf } from '@/lib/permissions';
import type { Card, CardCover, ID, ISO, MemberId } from '@/types';

export type CardPosition = 'top' | 'bottom' | number;

export interface CreateCardInput {
  listId: ID;
  title: string;
  /** Défaut : `bottom`. Un nombre = index parmi les cartes visibles. */
  position?: CardPosition;
  description?: string;
  due?: ISO;
  start?: ISO;
  labelIds?: ID[];
  memberIds?: MemberId[];
}

function resolveIndex(position: CardPosition | undefined, count: number): number {
  if (position === 'top') return 0;
  if (typeof position === 'number') return position;
  return count;
}

export function createCard(d: Data, ctx: Ctx, input: CreateCardInput): ID | null {
  if (!allowList(d, ctx, input.listId, 'card.edit')) return null;
  const list = d.lists[input.listId];
  const title = input.title.trim();
  if (!list || !title) return null;
  const siblings = cardsOf(d, list.id);
  const card = makeCard({
    boardId: list.boardId,
    listId: list.id,
    title,
    pos: insertPosition(siblings, resolveIndex(input.position, siblings.length)),
    createdBy: ctx.me,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    description: input.description ?? '',
    labelIds: input.labelIds ? [...input.labelIds] : [],
    memberIds: input.memberIds ? [...input.memberIds] : [],
    ...(input.due ? { due: input.due } : {}),
    ...(input.start ? { start: input.start } : {}),
  });
  d.cards[card.id] = card;
  log(d, ctx, list.boardId, 'card.create', { card: title, list: list.title }, card.id);
  return card.id;
}

/** Crée plusieurs cartes d'un coup (collage de plusieurs lignes), dans l'ordre donné. */
export function createCards(d: Data, ctx: Ctx, listId: ID, titles: string[], position: CardPosition = 'bottom'): ID[] {
  if (!allowList(d, ctx, listId, 'card.edit')) return [];
  const ids: ID[] = [];
  const clean = titles.map((t) => t.trim()).filter(Boolean);
  const base = resolveIndex(position, cardsOf(d, listId).length);
  clean.forEach((title, i) => {
    const id = createCard(d, ctx, { listId, title, position: base + i });
    if (id) ids.push(id);
  });
  return ids;
}

export function updateCard(d: Data, ctx: Ctx, cardId: ID, patch: { title?: string; description?: string }): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card) return;
  if (patch.title !== undefined) {
    const title = patch.title.trim();
    if (title && title !== card.title) {
      log(d, ctx, card.boardId, 'card.rename', { from: card.title, to: title }, cardId);
      card.title = title;
    }
  }
  if (patch.description !== undefined && patch.description !== card.description) {
    card.description = patch.description;
    log(d, ctx, card.boardId, 'card.describe', { card: card.title }, cardId);
  }
  touchCard(card, ctx);
}

/**
 * Destination d'un déplacement ou d'une copie. Une seule précision de place parmi `index`
 * (parmi les cartes visibles de la liste, carte déplacée exclue), `beforeCardId` ou
 * `afterCardId` ; aucune = en bas de la liste.
 */
export interface CardTarget {
  listId: ID;
  index?: number;
  beforeCardId?: ID;
  afterCardId?: ID;
}

function targetIndex(siblings: Card[], target: CardTarget): number {
  if (target.beforeCardId) {
    const i = siblings.findIndex((c) => c.id === target.beforeCardId);
    if (i !== -1) return i;
  }
  if (target.afterCardId) {
    const i = siblings.findIndex((c) => c.id === target.afterCardId);
    if (i !== -1) return i + 1;
  }
  return target.index ?? siblings.length;
}

export function moveCard(d: Data, ctx: Ctx, cardId: ID, target: CardTarget): void {
  if (!allowCard(d, ctx, cardId) || !allowList(d, ctx, target.listId, 'card.edit')) return;
  const card = d.cards[cardId];
  const list = d.lists[target.listId];
  if (!card || !list) return;
  const toBoard = d.boards[list.boardId];
  if (!toBoard) return;
  const fromList = d.lists[card.listId];
  const siblings = cardsOf(d, list.id).filter((c) => c.id !== cardId);
  card.pos = insertPosition(siblings, targetIndex(siblings, target));
  if (card.listId !== list.id) {
    if (card.boardId !== list.boardId) adaptCardToBoard(d, card, d.boards[card.boardId], toBoard);
    card.listId = list.id;
    log(d, ctx, list.boardId, 'card.move', { card: card.title, from: fromList?.title ?? '', to: list.title }, cardId);
  }
  touchCard(card, ctx);
}

export interface CopyCardOptions extends CardTarget {
  title?: string;
  /** Ce qui est conservé ; tout est à `true` par défaut. */
  keep?: Partial<Record<'labels' | 'members' | 'checklists' | 'attachments' | 'comments' | 'customFields' | 'dates', boolean>>;
}

export function copyCard(d: Data, ctx: Ctx, cardId: ID, options: CopyCardOptions): ID | null {
  if (!allowList(d, ctx, options.listId, 'card.edit')) return null;
  const source = d.cards[cardId];
  const list = d.lists[options.listId];
  const toBoard = list ? d.boards[list.boardId] : undefined;
  if (!source || !list || !toBoard) return null;
  const sourceBoard = d.boards[source.boardId];
  if (sourceBoard && !canViewBoard(sourceBoard, ctx.me)) {
    deny(ctx, 'Vous n’avez pas accès à cette carte.');
    return null;
  }
  const keep = { labels: true, members: true, checklists: true, attachments: true, comments: true, customFields: true, dates: true, ...options.keep };
  const pruned: Card = {
    ...source,
    attachments: keep.attachments ? source.attachments : [],
  };
  if (!keep.attachments) delete pruned.cover;
  const copy = cloneCard(d, pruned, ctx);
  copy.title = options.title?.trim() || source.title;
  copy.archived = false;
  copy.isTemplate = false;
  if (!keep.labels) copy.labelIds = [];
  if (!keep.members) copy.memberIds = [];
  if (!keep.checklists) copy.checklists = [];
  if (!keep.comments) copy.comments = [];
  if (!keep.customFields) copy.customFieldValues = {};
  if (!keep.dates) {
    delete copy.start;
    delete copy.due;
    delete copy.reminderMinutes;
    copy.dueComplete = false;
  }
  const siblings = cardsOf(d, list.id);
  copy.listId = list.id;
  copy.pos = insertPosition(siblings, targetIndex(siblings, options));
  d.cards[copy.id] = copy;
  adaptCardToBoard(d, d.cards[copy.id] as Card, d.boards[source.boardId], toBoard);
  log(d, ctx, list.boardId, 'card.copy', { card: copy.title, from: source.title, list: list.title }, copy.id);
  return copy.id;
}

export function setCardArchived(d: Data, ctx: Ctx, cardId: ID, archived: boolean): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card || card.archived === archived) return;
  card.archived = archived;
  if (!archived) {
    // Restaurée en bas de sa liste.
    const siblings = cardsOf(d, card.listId).filter((c) => c.id !== cardId);
    card.pos = insertPosition(siblings, siblings.length);
  }
  touchCard(card, ctx);
  log(d, ctx, card.boardId, archived ? 'card.archive' : 'card.restore', { card: card.title }, cardId);
}

/**
 * Retire une carte et tout ce qui la référence : liens bidirectionnels, pièces jointes
 * « carte » pointant vers elle, fichiers joints. Sans journal (usage interne et cascade).
 */
export function removeCard(d: Data, cardId: ID): void {
  const card = d.cards[cardId];
  if (!card) return;
  for (const att of card.attachments) if (att.kind === 'file') delete d.files[att.id];
  delete d.cards[cardId];
  for (const other of Object.values(d.cards)) {
    if (other.linkedCardIds.includes(cardId)) other.linkedCardIds = other.linkedCardIds.filter((id) => id !== cardId);
    if (other.attachments.some((a) => a.kind === 'card' && a.refId === cardId)) {
      other.attachments = other.attachments.filter((a) => !(a.kind === 'card' && a.refId === cardId));
    }
  }
}

export function deleteCard(d: Data, ctx: Ctx, cardId: ID): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card) return;
  removeCard(d, cardId);
  log(d, ctx, card.boardId, 'card.delete', { card: card.title });
}

export interface CardDatesPatch {
  /** `null` = retirer. Absent = inchangé. */
  start?: ISO | null;
  due?: ISO | null;
  reminderMinutes?: number | null;
}

export function setCardDates(d: Data, ctx: Ctx, cardId: ID, patch: CardDatesPatch): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card) return;
  if (patch.start !== undefined) {
    if (patch.start) card.start = patch.start;
    else delete card.start;
  }
  if (patch.due !== undefined) {
    if (patch.due) card.due = patch.due;
    else {
      delete card.due;
      delete card.reminderMinutes;
      card.dueComplete = false;
    }
  }
  if (patch.reminderMinutes !== undefined) {
    if (patch.reminderMinutes !== null && card.due) card.reminderMinutes = patch.reminderMinutes;
    else delete card.reminderMinutes;
  }
  touchCard(card, ctx);
  log(d, ctx, card.boardId, 'card.dates', { card: card.title, due: card.due ?? '', start: card.start ?? '' }, cardId);
}

export function setDueComplete(d: Data, ctx: Ctx, cardId: ID, complete: boolean): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card || card.dueComplete === complete) return;
  card.dueComplete = complete;
  touchCard(card, ctx);
  log(d, ctx, card.boardId, complete ? 'card.complete' : 'card.uncomplete', { card: card.title }, cardId);
}

/** Bascule (ou force) une étiquette du tableau sur la carte. */
export function toggleCardLabel(d: Data, ctx: Ctx, cardId: ID, labelId: ID, on?: boolean): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card || !d.boards[card.boardId]?.labels.some((l) => l.id === labelId)) return;
  toggleIn(card.labelIds, labelId, on);
  touchCard(card, ctx);
}

/**
 * Bascule (ou force) un membre sur la carte. Assigner une personne extérieure au tableau l'y
 * ajoute comme `member` — ce qui exige `board.admin`.
 */
export function toggleCardMember(d: Data, ctx: Ctx, cardId: ID, memberId: MemberId, on?: boolean): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card || !memberId) return;
  const board = d.boards[card.boardId];
  const adding = on ?? !card.memberIds.includes(memberId);
  if (adding && board && roleOf(board, memberId) === undefined) {
    // Une personne extérieure au tableau : seul un administrateur peut l'y faire entrer.
    if (!allow(d, ctx, board.id, 'board.admin')) return;
    board.roles[memberId] = 'member';
    board.memberIds = Object.keys(board.roles);
  }
  const added = toggleIn(card.memberIds, memberId, on);
  touchCard(card, ctx);
  log(d, ctx, card.boardId, added ? 'card.member.add' : 'card.member.remove', { card: card.title, member: memberId }, cardId);
}

/** `null` retire la couverture. Une couverture image doit désigner une pièce jointe de la carte. */
export function setCardCover(d: Data, ctx: Ctx, cardId: ID, cover: CardCover | null): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card) return;
  if (!cover) delete card.cover;
  else if (cover.kind === 'color' || card.attachments.some((a) => a.id === cover.value && a.kind === 'file')) card.cover = cover;
  touchCard(card, ctx);
}

export function toggleWatch(d: Data, ctx: Ctx, cardId: ID, on?: boolean): void {
  if (!allowCard(d, ctx, cardId, 'comment')) return;
  const card = d.cards[cardId];
  if (!card || !ctx.me) return;
  toggleIn(card.watchers, ctx.me, on);
}

export function setCardTemplate(d: Data, ctx: Ctx, cardId: ID, isTemplate: boolean): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card || card.isTemplate === isTemplate) return;
  card.isTemplate = isTemplate;
  touchCard(card, ctx);
  if (isTemplate) log(d, ctx, card.boardId, 'card.template', { card: card.title }, cardId);
}

/** Lie (ou délie avec `null`) l'événement d'agenda « temps de travail » de la carte. */
export function setCardCalendarEvent(d: Data, ctx: Ctx, cardId: ID, eventId: string | null): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  if (!card) return;
  if (eventId) card.calendarEventId = eventId;
  else delete card.calendarEventId;
  touchCard(card, ctx);
}
