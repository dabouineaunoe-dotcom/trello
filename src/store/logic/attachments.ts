import type { Ctx, Data } from '../state';
import { allowCard, deny, log, toggleIn, touchCard } from './helpers';
import { newId } from '@/lib/ids';
import { parseFlowboardLink } from '@/lib/links';
import { isSafeHttpsUrl } from '@/lib/markdown';
import { canViewBoard } from '@/lib/permissions';
import type { Attachment, Card, ID } from '@/types';

// ------------------------------------------------------------------------ liens entre cartes

const NOT_VISIBLE = 'Cette carte n’est pas accessible.';

/** Vrai si la carte existe et que son tableau est visible de l'utilisateur ; sinon refus signalé. */
function canSeeCard(d: Data, ctx: Ctx, cardId: ID): boolean {
  const card = d.cards[cardId];
  const board = card ? d.boards[card.boardId] : undefined;
  if (!card || !board) return false;
  return canViewBoard(board, ctx.me) || deny(ctx, NOT_VISIBLE);
}

/**
 * Lie deux cartes dans les deux sens. Exige `card.edit` sur la carte `a` et la visibilité de
 * `b` : le lien réciproque est maintenu par le store, même sur un tableau où l'on n'est
 * qu'observateur. Renvoie `false` si rien n'a changé.
 */
export function linkCards(d: Data, ctx: Ctx, aId: ID, bId: ID): boolean {
  if (aId === bId || !allowCard(d, ctx, aId) || !canSeeCard(d, ctx, bId)) return false;
  const a = d.cards[aId];
  const b = d.cards[bId];
  if (!a || !b) return false;
  const changedA = !a.linkedCardIds.includes(bId) && toggleIn(a.linkedCardIds, bId, true);
  const changedB = !b.linkedCardIds.includes(aId) && toggleIn(b.linkedCardIds, aId, true);
  if (!changedA && !changedB) return false;
  touchCard(a, ctx);
  touchCard(b, ctx);
  log(d, ctx, a.boardId, 'card.link', { card: a.title, other: b.title }, aId);
  log(d, ctx, b.boardId, 'card.link', { card: b.title, other: a.title }, bId);
  return true;
}

/** Délie deux cartes dans les deux sens et retire les pièces jointes « carte » réciproques. */
export function unlinkCards(d: Data, ctx: Ctx, aId: ID, bId: ID): void {
  if (!allowCard(d, ctx, aId)) return;
  const a = d.cards[aId];
  const b = d.cards[bId];
  for (const [card, otherId] of [
    [a, bId],
    [b, aId],
  ] as const) {
    if (!card) continue;
    card.linkedCardIds = card.linkedCardIds.filter((id) => id !== otherId);
    card.attachments = card.attachments.filter((att) => !(att.kind === 'card' && att.refId === otherId));
    touchCard(card, ctx);
  }
  if (a && b) log(d, ctx, a.boardId, 'card.unlink', { card: a.title, other: b.title }, aId);
}

// --------------------------------------------------------------------------- pièces jointes

export type AttachResult = { ok: true; id: ID } | { ok: false; reason: 'missing' | 'forbidden' | 'bad_url' | 'too_large' | 'bad_type' | 'duplicate' };

const REFUSED: AttachResult = { ok: false, reason: 'forbidden' };

function pushAttachment(d: Data, ctx: Ctx, card: Card, att: Omit<Attachment, 'id' | 'addedAt' | 'addedBy'>): ID {
  const id = newId();
  card.attachments.push({ ...att, id, addedAt: ctx.now, addedBy: ctx.me });
  touchCard(card, ctx);
  log(d, ctx, card.boardId, 'card.attach', { card: card.title, name: att.name, kind: att.kind }, card.id);
  return id;
}

/** Joint une carte (vignette riche) et crée le lien bidirectionnel. */
export function addCardAttachment(d: Data, ctx: Ctx, cardId: ID, targetCardId: ID): AttachResult {
  if (!allowCard(d, ctx, cardId)) return REFUSED;
  const card = d.cards[cardId];
  const target = d.cards[targetCardId];
  if (!card || !target || cardId === targetCardId) return { ok: false, reason: 'missing' };
  if (!canSeeCard(d, ctx, targetCardId)) return REFUSED;
  if (card.attachments.some((a) => a.kind === 'card' && a.refId === targetCardId)) return { ok: false, reason: 'duplicate' };
  const id = pushAttachment(d, ctx, card, { kind: 'card', name: target.title, refId: targetCardId });
  linkCards(d, ctx, cardId, targetCardId);
  return { ok: true, id };
}

export function addBoardAttachment(d: Data, ctx: Ctx, cardId: ID, boardId: ID): AttachResult {
  if (!allowCard(d, ctx, cardId)) return REFUSED;
  const card = d.cards[cardId];
  const board = d.boards[boardId];
  if (!card || !board) return { ok: false, reason: 'missing' };
  if (!canViewBoard(board, ctx.me)) {
    deny(ctx, 'Ce tableau n’est pas accessible.');
    return REFUSED;
  }
  if (card.attachments.some((a) => a.kind === 'board' && a.refId === boardId)) return { ok: false, reason: 'duplicate' };
  return { ok: true, id: pushAttachment(d, ctx, card, { kind: 'board', name: board.title, refId: boardId }) };
}

/**
 * Joint un lien. Un lien Flowboard (`#c-…` / `#b-…`, adresse complète ou non) vers une carte ou
 * un tableau existant devient une pièce jointe « carte » / « tableau ». Sinon `https://` exigé.
 */
export function addLinkAttachment(d: Data, ctx: Ctx, cardId: ID, input: { url: string; name?: string }): AttachResult {
  if (!allowCard(d, ctx, cardId)) return REFUSED;
  const card = d.cards[cardId];
  if (!card) return { ok: false, reason: 'missing' };
  const internal = parseFlowboardLink(input.url);
  if (internal?.kind === 'card' && d.cards[internal.id]) return addCardAttachment(d, ctx, cardId, internal.id);
  if (internal?.kind === 'board' && d.boards[internal.id]) return addBoardAttachment(d, ctx, cardId, internal.id);
  const url = input.url.trim();
  if (!isSafeHttpsUrl(url)) return { ok: false, reason: 'bad_url' };
  return { ok: true, id: pushAttachment(d, ctx, card, { kind: 'link', name: input.name?.trim() || url, url }) };
}

export const ATTACHMENT_MIME_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf'] as const;

export interface FileInput {
  name: string;
  mime: string;
  bytes: number;
  /** `data:<mime>;base64,…` (résultat de `FileReader.readAsDataURL`). */
  dataUrl: string;
}

/** Joint un fichier (image ou PDF). Le contenu est stocké à part, dans `files/<id>`. */
export function addFileAttachment(d: Data, ctx: Ctx, cardId: ID, file: FileInput): AttachResult {
  if (!allowCard(d, ctx, cardId)) return REFUSED;
  const card = d.cards[cardId];
  if (!card) return { ok: false, reason: 'missing' };
  if (!(ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.mime) || !file.dataUrl.startsWith(`data:${file.mime};base64,`)) {
    return { ok: false, reason: 'bad_type' };
  }
  if (file.bytes > ctx.limits.maxAttachmentBytes) return { ok: false, reason: 'too_large' };
  const id = pushAttachment(d, ctx, card, { kind: 'file', name: file.name.trim() || 'Fichier', mime: file.mime, bytes: file.bytes });
  d.files[id] = { id, boardId: card.boardId, cardId, dataUrl: file.dataUrl };
  return { ok: true, id };
}

export function renameAttachment(d: Data, ctx: Ctx, cardId: ID, attachmentId: ID, name: string): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  const att = card?.attachments.find((a) => a.id === attachmentId);
  if (!card || !att || !name.trim()) return;
  att.name = name.trim();
  touchCard(card, ctx);
}

/** Retire une pièce jointe ; « carte » : délie aussi les deux cartes ; « fichier » : supprime le contenu. */
export function removeAttachment(d: Data, ctx: Ctx, cardId: ID, attachmentId: ID): void {
  if (!allowCard(d, ctx, cardId)) return;
  const card = d.cards[cardId];
  const att = card?.attachments.find((a) => a.id === attachmentId);
  if (!card || !att) return;
  card.attachments = card.attachments.filter((a) => a.id !== attachmentId);
  if (att.kind === 'file') delete d.files[att.id];
  if (card.cover?.kind === 'image' && card.cover.value === attachmentId) delete card.cover;
  touchCard(card, ctx);
  log(d, ctx, card.boardId, 'card.detach', { card: card.title, name: att.name }, cardId);
  if (att.kind === 'card' && att.refId) unlinkCards(d, ctx, cardId, att.refId);
}
