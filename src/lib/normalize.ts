/**
 * Assainissement des données non fiables (base partagée, import, localStorage) vers le modèle.
 * Chaque `normalizeX` renvoie une entité complète et bien typée, ou `null` si l'essentiel manque.
 * Rien ici ne lève d'exception : une donnée abîmée est réparée ou ignorée.
 */
import { clampBlur, DEFAULT_BACKGROUND, isKnownBackground } from './backgrounds';
import { isLabelColor, isLabelShade } from './colors';
import { isSafeKey } from './ids';
import { normalizeCard } from './normalizeCard';
import { normalizePrefs } from './normalizePrefs';
import { boardV2Fields, watchersField, normalizeAutomation, normalizeGithubConfig, normalizeNotification, normalizeSubscription } from './normalizeV2';
import { bool, EPOCH, isObject, isoOr, key, keys, list, num, oneOf, str, type Raw } from './sanitize';
import { BOARD_ROLES } from '@/types';
import type { Activity, Board, BoardBackground, BoardRole, CollectionMap, CollectionName, CustomFieldDef, FileBlob, Label, List } from '@/types';

export { normalizeCard, normalizePrefs };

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
    kind: oneOf(raw.kind, ['color', 'gradient', 'image', 'animated'] as const, 'gradient'),
    value: str(raw.value),
  };
  if (bg.kind === 'image') {
    const blur = clampBlur(raw.blur);
    if (blur) bg.blur = blur;
  }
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
    ...boardV2Fields(raw),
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
  Object.assign(out, watchersField(raw.watchers));
  return out;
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

const NORMALIZERS: { [C in CollectionName]: (raw: unknown) => CollectionMap[C] | null } = {
  boards: normalizeBoard,
  lists: normalizeList,
  cards: normalizeCard,
  activity: normalizeActivity,
  files: normalizeFile,
  notifications: normalizeNotification,
  automations: normalizeAutomation,
  github: normalizeGithubConfig,
  subscriptions: normalizeSubscription,
};

/** Assainit un document brut de la collection `name`. */
export function normalizeEntity<C extends CollectionName>(name: C, raw: unknown): CollectionMap[C] | null {
  return NORMALIZERS[name](raw);
}
