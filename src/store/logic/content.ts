import type { Ctx, Data } from '../state';
import { createCard } from './cards';
import { allowCard, log, moveInArray, toggleIn, touchCard } from './helpers';
import { newId } from '@/lib/ids';
import { parseFlowboardLink } from '@/lib/links';
import { isSafeHttpsUrl } from '@/lib/markdown';
import type { Attachment, Card, CheckItem, Checklist, CustomFieldValue, ID, ISO, MemberId } from '@/types';

// ------------------------------------------------------------------------------- checklists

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

export function addCheckItem(d: Data, ctx: Ctx, cardId: ID, checklistId: ID, text: string, index?: number): ID | null {
  if (!allowCard(d, ctx, cardId)) return null;
  const found = findChecklist(d, cardId, checklistId);
  const clean = text.trim();
  if (!found || !clean) return null;
  const item: CheckItem = { id: newId(), text: clean, done: false };
  found.checklist.items.splice(index ?? found.checklist.items.length, 0, item);
  touchCard(found.card, ctx);
  return item.id;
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
  if (patch.text?.trim()) item.text = patch.text.trim();
  if (patch.done !== undefined && patch.done !== item.done) {
    item.done = patch.done;
    log(d, ctx, card.boardId, patch.done ? 'card.checkitem.done' : 'card.checkitem.undone', { card: card.title, item: item.text }, cardId);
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

// ------------------------------------------------------------------------ liens entre cartes

/** Lie deux cartes dans les deux sens. Renvoie `false` si rien n'a changé. */
export function linkCards(d: Data, ctx: Ctx, aId: ID, bId: ID): boolean {
  if (!allowCard(d, ctx, aId) || !allowCard(d, ctx, bId)) return false;
  const a = d.cards[aId];
  const b = d.cards[bId];
  if (!a || !b || aId === bId) return false;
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

// ----------------------------------------------------------------------------- commentaires

export function addComment(d: Data, ctx: Ctx, cardId: ID, text: string): ID | null {
  if (!allowCard(d, ctx, cardId, 'comment')) return null;
  const card = d.cards[cardId];
  const clean = text.trim();
  if (!card || !clean) return null;
  const id = newId();
  card.comments.push({ id, authorId: ctx.me, text: clean, createdAt: ctx.now });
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
