/**
 * Assainissement des données non fiables (base partagée, import, localStorage) vers le modèle.
 * Chaque `normalizeX` renvoie une entité complète et bien typée, ou `null` si l'essentiel manque.
 * Rien ici ne lève d'exception : une donnée abîmée est réparée ou ignorée.
 */
import { DEFAULT_BACKGROUND, isKnownBackground } from './backgrounds';
import { isLabelColor, isLabelShade } from './colors';
import { parseDate } from './dates';
import { DEFAULT_PREFS } from './factories';
import { isSafeKey } from './ids';
import { BOARD_ROLES } from '@/types';
import type {
  Activity,
  Attachment,
  Board,
  BoardBackground,
  BoardRole,
  Card,
  CardCover,
  CheckItem,
  Checklist,
  CollectionMap,
  CollectionName,
  Comment,
  CustomFieldDef,
  CustomFieldValue,
  FileBlob,
  InboxItem,
  ISO,
  Label,
  List,
  UserPrefs,
} from '@/types';

type Raw = Record<string, unknown>;

function isObject(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}
function bool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function key(value: unknown): string | null {
  return isSafeKey(value) ? value : null;
}
function iso(value: unknown): ISO | undefined {
  return typeof value === 'string' && parseDate(value) ? value : undefined;
}
function isoOr(value: unknown, fallback: ISO): ISO {
  return iso(value) ?? fallback;
}
function list<T>(value: unknown, map: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const item of value) {
    const mapped = map(item);
    if (mapped !== null) out.push(mapped);
  }
  return out;
}
function keys(value: unknown): string[] {
  return [...new Set(list(value, key))];
}
function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

const EPOCH: ISO = '1970-01-01T00:00:00.000Z';

function normalizeLabel(raw: unknown): Label | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  return {
    id,
    name: str(raw.name),
    color: isLabelColor(raw.color) ? raw.color : 'black',
    shade: isLabelShade(raw.shade) ? raw.shade : 'base',
  };
}

function normalizeCustomField(raw: unknown): CustomFieldDef | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  const type = oneOf(raw.type, ['text', 'number', 'date', 'checkbox', 'list'] as const, 'text');
  const def: CustomFieldDef = { id, name: str(raw.name), type, showOnFront: bool(raw.showOnFront) };
  if (type === 'list') {
    def.options = list(raw.options, (o) => {
      if (!isObject(o)) return null;
      const oid = key(o.id);
      if (!oid) return null;
      return isLabelColor(o.color) ? { id: oid, label: str(o.label), color: o.color } : { id: oid, label: str(o.label) };
    });
  }
  return def;
}

function normalizeBackground(raw: unknown): BoardBackground {
  if (!isObject(raw)) return DEFAULT_BACKGROUND;
  const bg: BoardBackground = {
    kind: oneOf(raw.kind, ['color', 'gradient', 'image'] as const, 'gradient'),
    value: str(raw.value),
  };
  return isKnownBackground(bg) ? bg : DEFAULT_BACKGROUND;
}

/**
 * Rôles d'un tableau. Données anciennes ou abîmées : on reconstruit depuis `ownerId` (admin) et
 * `memberIds` (membres) ; s'il ne reste aucun admin, le créateur (sinon le premier membre) le devient.
 */
function normalizeRoles(raw: Raw, ownerId: string): Record<string, BoardRole> {
  const roles: Record<string, BoardRole> = {};
  if (isObject(raw.roles)) {
    for (const [k, v] of Object.entries(raw.roles)) {
      if (isSafeKey(k)) roles[k] = oneOf(v, BOARD_ROLES, 'observer');
    }
  } else {
    for (const m of keys(raw.memberIds)) roles[m] = 'member';
    if (ownerId) roles[ownerId] = 'admin';
  }
  if (!Object.values(roles).includes('admin')) {
    const promoted = ownerId && Object.hasOwn(roles, ownerId) ? ownerId : (Object.keys(roles)[0] ?? ownerId);
    if (promoted) roles[promoted] = 'admin';
  }
  return roles;
}

export function normalizeBoard(raw: unknown): Board | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  const createdAt = isoOr(raw.createdAt, EPOCH);
  const ownerId = key(raw.ownerId) ?? '';
  const roles = normalizeRoles(raw, ownerId);
  return {
    id,
    title: str(raw.title, 'Sans titre'),
    description: str(raw.description),
    background: normalizeBackground(raw.background),
    visibility: oneOf(raw.visibility, ['private', 'workspace', 'public'] as const, 'workspace'),
    closed: bool(raw.closed),
    createdAt,
    updatedAt: isoOr(raw.updatedAt, createdAt),
    labels: list(raw.labels, normalizeLabel),
    customFields: list(raw.customFields, normalizeCustomField),
    roles,
    memberIds: Object.keys(roles),
    ownerId,
  };
}

export function normalizeList(raw: unknown): List | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  const boardId = key(raw.boardId);
  if (!id || !boardId) return null;
  const out: List = {
    id,
    boardId,
    title: str(raw.title),
    pos: num(raw.pos),
    archived: bool(raw.archived),
    collapsed: bool(raw.collapsed),
  };
  if (isLabelColor(raw.color)) out.color = raw.color;
  return out;
}

function normalizeCheckItem(raw: unknown): CheckItem | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  const item: CheckItem = { id, text: str(raw.text), done: bool(raw.done) };
  const due = iso(raw.due);
  if (due) item.due = due;
  const memberId = key(raw.memberId);
  if (memberId) item.memberId = memberId;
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
  return card;
}

export function normalizeActivity(raw: unknown): Activity | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  const boardId = key(raw.boardId);
  if (!id || !boardId) return null;
  const data: Record<string, string> = {};
  if (isObject(raw.data)) {
    for (const [k, v] of Object.entries(raw.data)) if (typeof v === 'string') data[k] = v;
  }
  const a: Activity = {
    id,
    boardId,
    actorId: key(raw.actorId) ?? '',
    type: str(raw.type, 'unknown'),
    data,
    at: isoOr(raw.at, EPOCH),
  };
  const cardId = key(raw.cardId);
  if (cardId) a.cardId = cardId;
  return a;
}

export function normalizeFile(raw: unknown): FileBlob | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  const boardId = key(raw.boardId);
  const cardId = key(raw.cardId);
  if (!id || !boardId || !cardId || typeof raw.dataUrl !== 'string' || !raw.dataUrl.startsWith('data:')) return null;
  return { id, boardId, cardId, dataUrl: raw.dataUrl };
}

function normalizeInboxItem(raw: unknown): InboxItem | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  if (!id) return null;
  const item: InboxItem = { id, title: str(raw.title), createdAt: isoOr(raw.createdAt, EPOCH) };
  if (typeof raw.note === 'string' && raw.note) item.note = raw.note;
  const due = iso(raw.due);
  if (due) item.due = due;
  return item;
}

/** Préférences : toute valeur absente ou invalide reprend le défaut. */
export function normalizePrefs(raw: unknown): UserPrefs {
  if (!isObject(raw)) return DEFAULT_PREFS;
  const planner = isObject(raw.planner) ? raw.planner : {};
  const boardViews: UserPrefs['boardViews'] = {};
  if (isObject(raw.boardViews)) {
    for (const [k, v] of Object.entries(raw.boardViews)) {
      if (isSafeKey(k)) boardViews[k] = oneOf(v, ['board', 'table', 'calendar'] as const, 'board');
    }
  }
  const prefs: UserPrefs = {
    theme: oneOf(raw.theme, ['light', 'dark', 'system'] as const, DEFAULT_PREFS.theme),
    starredBoardIds: keys(raw.starredBoardIds),
    recentBoardIds: keys(raw.recentBoardIds).slice(0, 12),
    sidebarOpen: bool(raw.sidebarOpen, DEFAULT_PREFS.sidebarOpen),
    inbox: { items: list(isObject(raw.inbox) ? raw.inbox.items : undefined, normalizeInboxItem) },
    labelsExpanded: bool(raw.labelsExpanded),
    boardViews,
    planner: {
      open: bool(planner.open),
      range: oneOf(planner.range, ['day', '3days', 'week'] as const, 'week'),
      hiddenCalendarIds: list(planner.hiddenCalendarIds, (x) => (typeof x === 'string' ? x : null)),
    },
    calendarOverlay: bool(raw.calendarOverlay),
  };
  if (typeof planner.defaultCalendarId === 'string') prefs.planner.defaultCalendarId = planner.defaultCalendarId;
  return prefs;
}

const NORMALIZERS: { [C in CollectionName]: (raw: unknown) => CollectionMap[C] | null } = {
  boards: normalizeBoard,
  lists: normalizeList,
  cards: normalizeCard,
  activity: normalizeActivity,
  files: normalizeFile,
};

/** Assainit un document brut de la collection `name`. */
export function normalizeEntity<C extends CollectionName>(name: C, raw: unknown): CollectionMap[C] | null {
  return NORMALIZERS[name](raw);
}
