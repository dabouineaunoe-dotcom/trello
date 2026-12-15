import type { Ctx, Data } from '../state';
import { allow, allowCard, log, toggleIn, touchCard } from './helpers';
import { roleOf } from '@/lib/permissions';
import type { CardCover, ID, ISO, MemberId } from '@/types';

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
