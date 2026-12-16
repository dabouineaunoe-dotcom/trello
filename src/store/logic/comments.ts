import type { Ctx, Data } from '../state';
import { allowCard, log, touchCard } from './helpers';
import { newId } from '@/lib/ids';
import type { CustomFieldValue, ID, MemberId } from '@/types';

// ----------------------------------------------------------------------------- commentaires

/**
 * @param options.mentionIds v2 : personnes choisies dans l'autocomplétion `@` (notifiées en plus
 * de celles reconnues dans le texte).
 */
export function addComment(d: Data, ctx: Ctx, cardId: ID, text: string, options: { mentionIds?: MemberId[] } = {}): ID | null {
  if (!allowCard(d, ctx, cardId, 'comment')) return null;
  const card = d.cards[cardId];
  const clean = text.trim();
  if (!card || !clean) return null;
  const id = newId();
  const mentions = [...new Set(options.mentionIds ?? [])].filter((m) => m && m !== ctx.me);
  card.comments.push({ id, authorId: ctx.me, text: clean, createdAt: ctx.now, ...(mentions.length ? { mentions } : {}) });
  touchCard(card, ctx);
  log(d, ctx, card.boardId, 'card.comment', { card: card.title }, cardId);
  return id;
}

/** Modifie un commentaire — seulement le sien. */
export function editComment(d: Data, ctx: Ctx, cardId: ID, commentId: ID, text: string): void {
  if (!allowCard(d, ctx, cardId, 'comment')) return;
  const card = d.cards[cardId];
  const comment = card?.comments.find((c) => c.id === commentId);
  const clean = text.trim();
  if (!card || !comment || !clean || comment.authorId !== ctx.me) return;
  comment.text = clean;
  comment.editedAt = ctx.now;
  touchCard(card, ctx);
}

/** Supprime un commentaire — seulement le sien. */
export function deleteComment(d: Data, ctx: Ctx, cardId: ID, commentId: ID): void {
  if (!allowCard(d, ctx, cardId, 'comment')) return;
  const card = d.cards[cardId];
  const comment = card?.comments.find((c) => c.id === commentId);
  if (!card || !comment || comment.authorId !== ctx.me) return;
  card.comments = card.comments.filter((c) => c.id !== commentId);
  touchCard(card, ctx);
}

// ---------------------------------------------------------------------- champs personnalisés

/** Définit (ou efface avec `null`) la valeur d'un champ ; la valeur est contrôlée selon le type. */
export function setCardCustomField(d: Data, ctx: Ctx, cardId: ID, fieldId: ID, value: CustomFieldValue): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  const def = card ? d.boards[card.boardId]?.customFields.find((f) => f.id === fieldId) : undefined;
  if (!card || !def) return;
  const valid =
    value === null ||
    (def.type === 'text' && typeof value === 'string') ||
    (def.type === 'number' && typeof value === 'number' && Number.isFinite(value)) ||
    (def.type === 'date' && typeof value === 'string') ||
    (def.type === 'checkbox' && typeof value === 'boolean') ||
    (def.type === 'list' && typeof value === 'string' && (def.options ?? []).some((o) => o.id === value));
  if (!valid) return;
  if (value === null || value === '' || value === false) delete card.customFieldValues[fieldId];
  else card.customFieldValues[fieldId] = value;
  touchCard(card, ctx);
}
