/** Assainissement d'une carte et de son contenu (voir `normalize`). */
import { isLabelColor } from './colors';
import { bool, EPOCH, iso, isObject, isoOr, key, keys, list, num, oneOf, str } from './sanitize';
import { isSafeKey } from './ids';
import { cardLinkOnly } from './links';
import { cardNumberField, normalizeCardGithub } from './normalizeV2';
import type { Attachment, Card, CardCover, CheckItem, Checklist, Comment, CustomFieldValue } from '@/types';

function normalizeCheckItem(raw: unknown): CheckItem | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  const item: CheckItem = { id, text: str(raw.text), done: bool(raw.done) };
  const due = iso(raw.due);
  if (due) item.due = due;
  const memberId = key(raw.memberId);
  if (memberId) item.memberId = memberId;
  // Élément-carte : champ enregistré, sinon dérivé en mémoire d'un texte qui n'est qu'un lien.
  const cardId = key(raw.cardId) ?? cardLinkOnly(item.text);
  if (cardId) item.cardId = cardId;
  return item;
}

function normalizeChecklist(raw: unknown): Checklist | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  return {
    id,
    title: str(raw.title, 'Checklist'),
    items: list(raw.items, normalizeCheckItem),
    hideCompleted: bool(raw.hideCompleted),
  };
}

function normalizeAttachment(raw: unknown): Attachment | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  const att: Attachment = {
    id,
    kind: oneOf(raw.kind, ['link', 'file', 'card', 'board'] as const, 'link'),
    name: str(raw.name),
    addedAt: isoOr(raw.addedAt, EPOCH),
    addedBy: key(raw.addedBy) ?? '',
  };
  if (typeof raw.url === 'string') att.url = raw.url;
  if (typeof raw.dataUrl === 'string') att.dataUrl = raw.dataUrl;
  if (typeof raw.mime === 'string') att.mime = raw.mime;
  if (typeof raw.bytes === 'number') att.bytes = num(raw.bytes);
  const refId = key(raw.refId);
  if (refId) att.refId = refId;
  return att;
}

function normalizeComment(raw: unknown): Comment | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  const c: Comment = {
    id,
    authorId: key(raw.authorId) ?? '',
    text: str(raw.text),
    createdAt: isoOr(raw.createdAt, EPOCH),
  };
  const editedAt = iso(raw.editedAt);
  if (editedAt) c.editedAt = editedAt;
  if (Array.isArray(raw.mentions)) c.mentions = keys(raw.mentions).slice(0, 50);
  return c;
}

function normalizeCover(raw: unknown): CardCover | undefined {
  if (!isObject(raw)) return undefined;
  const kind = oneOf(raw.kind, ['color', 'image'] as const, 'color');
  const value = str(raw.value);
  if (kind === 'color' ? !isLabelColor(value) : !isSafeKey(value)) return undefined;
  return { kind, value, size: oneOf(raw.size, ['normal', 'full'] as const, 'normal') };
}

function normalizeFieldValues(raw: unknown): Record<string, CustomFieldValue> {
  const out: Record<string, CustomFieldValue> = {};
  if (!isObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!isSafeKey(k)) continue;
    if (v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) {
      out[k] = v;
    }
  }
  return out;
}

export function normalizeCard(raw: unknown): Card | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  const boardId = key(raw.boardId);
  const listId = key(raw.listId);
  if (!id || !boardId || !listId) return null;
  const createdAt = isoOr(raw.createdAt, EPOCH);
  const card: Card = {
    id,
    boardId,
    listId,
    pos: num(raw.pos),
    title: str(raw.title),
    description: str(raw.description),
    labelIds: keys(raw.labelIds),
    memberIds: keys(raw.memberIds),
    dueComplete: bool(raw.dueComplete),
    checklists: list(raw.checklists, normalizeChecklist),
    attachments: list(raw.attachments, normalizeAttachment),
    comments: list(raw.comments, normalizeComment),
    customFieldValues: normalizeFieldValues(raw.customFieldValues),
    linkedCardIds: keys(raw.linkedCardIds).filter((x) => x !== id),
    archived: bool(raw.archived),
    isTemplate: bool(raw.isTemplate),
    watchers: keys(raw.watchers),
    createdAt,
    updatedAt: isoOr(raw.updatedAt, createdAt),
    createdBy: key(raw.createdBy) ?? '',
  };
  const start = iso(raw.start);
  if (start) card.start = start;
  const due = iso(raw.due);
  if (due) card.due = due;
  if (typeof raw.reminderMinutes === 'number' && raw.reminderMinutes >= 0) card.reminderMinutes = num(raw.reminderMinutes);
  const cover = normalizeCover(raw.cover);
  if (cover) card.cover = cover;
  if (typeof raw.calendarEventId === 'string' && raw.calendarEventId) card.calendarEventId = raw.calendarEventId;
  // v2 : facultatifs ; un numéro absent est dérivé par le store (lib/numbering), jamais ici.
  const number = cardNumberField(raw.number);
  if (number !== undefined) card.number = number;
  const github = normalizeCardGithub(raw.github);
  if (github) card.github = github;
  return card;
}

