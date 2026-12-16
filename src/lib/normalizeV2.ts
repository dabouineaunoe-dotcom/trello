/** Assainissement des entités v2 (SPEC §9 à §11) — voir `normalize`. Rien ne lève. */
import { isGithubRepo, parseGithubUrl } from './github';
import { isBoardKey } from './numbering';
import { bool, EPOCH, iso, isObject, isoOr, key, keys, list, num, oneOf, str } from './sanitize';
import { NOTIFICATION_TYPES } from '@/types';
import type {
  AppNotification,
  Automation,
  AutomationAction,
  AutomationCondition,
  AutomationTrigger,
  CardGithub,
  EmailSubscription,
  GitHubBoardConfig,
  GitHubLink,
  GitHubRules,
  NotificationType,
} from '@/types';

export function isNotificationType(value: unknown): value is NotificationType {
  return typeof value === 'string' && (NOTIFICATION_TYPES as readonly string[]).includes(value);
}

function stringRecord(raw: unknown, maxLength = 2000): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObject(raw)) return out;
  for (const [k, v] of Object.entries(raw)) if (typeof v === 'string') out[k] = v.slice(0, maxLength);
  return out;
}

// ---------------------------------------------------------------------------- notifications

export function normalizeNotification(raw: unknown): AppNotification | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  const userId = key(raw.userId);
  const boardId = key(raw.boardId);
  if (!id || !userId || !boardId || !isNotificationType(raw.type)) return null;
  const n: AppNotification = {
    id,
    userId,
    boardId,
    type: raw.type,
    actorId: key(raw.actorId) ?? '',
    data: stringRecord(raw.data),
    createdAt: isoOr(raw.createdAt, EPOCH),
    read: bool(raw.read),
  };
  const cardId = key(raw.cardId);
  if (cardId) n.cardId = cardId;
  const emailedAt = iso(raw.emailedAt);
  if (emailedAt) n.emailedAt = emailedAt;
  return n;
}

// ------------------------------------------------------------------------- abonnements e-mail

const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;

export function isEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && EMAIL.test(value);
}

export function normalizeSubscription(raw: unknown): EmailSubscription | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id) ?? key(raw.userId);
  if (!id || !isEmail(raw.email)) return null;
  const sub: EmailSubscription = {
    id,
    userId: id,
    email: raw.email,
    mode: oneOf(raw.mode, ['hourly', 'daily'] as const, 'daily'),
    types: [...new Set(list(raw.types, (t) => (isNotificationType(t) ? t : null)))],
    enabled: bool(raw.enabled),
    updatedAt: isoOr(raw.updatedAt, EPOCH),
  };
  const lastSentAt = iso(raw.lastSentAt);
  if (lastSentAt) sub.lastSentAt = lastSentAt;
  return sub;
}

// ---------------------------------------------------------------------------- automatisations

export function normalizeTrigger(raw: unknown): AutomationTrigger | null {
  if (!isObject(raw)) return null;
  const listId = key(raw.listId);
  switch (raw.type) {
    case 'card.created':
    case 'card.moved':
      return listId ? { type: raw.type, listId } : { type: raw.type };
    case 'card.completed':
    case 'checklist.completed':
      return { type: raw.type };
    case 'label.added': {
      const labelId = key(raw.labelId);
      return labelId ? { type: 'label.added', labelId } : { type: 'label.added' };
    }
    case 'member.added': {
      const memberId = key(raw.memberId);
      return memberId ? { type: 'member.added', memberId } : { type: 'member.added' };
    }
    case 'github.pr':
      return { type: 'github.pr', state: oneOf(raw.state, ['opened', 'merged', 'closed'] as const, 'opened') };
    default:
      return null;
  }
}

export function normalizeCondition(raw: unknown): AutomationCondition | null {
  if (!isObject(raw)) return null;
  switch (raw.type) {
    case 'inList': {
      const listId = key(raw.listId);
      return listId ? { type: 'inList', listId } : null;
    }
    case 'hasLabel':
    case 'notHasLabel': {
      const labelId = key(raw.labelId);
      return labelId ? { type: raw.type, labelId } : null;
    }
    case 'hasMember': {
      const memberId = key(raw.memberId);
      return memberId ? { type: 'hasMember', memberId } : null;
    }
    case 'isComplete':
    case 'hasDue':
      return typeof raw.value === 'boolean' ? { type: raw.type, value: raw.value } : null;
    default:
      return null;
  }
}

export const MAX_DUE_DAYS = 3650;

export function normalizeAction(raw: unknown): AutomationAction | null {
  if (!isObject(raw)) return null;
  switch (raw.type) {
    case 'moveToList': {
      const listId = key(raw.listId);
      if (!listId) return null;
      return raw.position === 'top' ? { type: 'moveToList', listId, position: 'top' } : { type: 'moveToList', listId };
    }
    case 'setComplete':
      return typeof raw.value === 'boolean' ? { type: 'setComplete', value: raw.value } : null;
    case 'addLabel':
    case 'removeLabel': {
      const labelId = key(raw.labelId);
      return labelId ? { type: raw.type, labelId } : null;
    }
    case 'addMember':
    case 'removeMember': {
      const memberId = key(raw.memberId);
      return memberId ? { type: raw.type, memberId } : null;
    }
    case 'setDueInDays': {
      const days = Math.round(num(raw.days, NaN));
      return Number.isFinite(days) && Math.abs(days) <= MAX_DUE_DAYS ? { type: 'setDueInDays', days } : null;
    }
    case 'addChecklist': {
      const title = str(raw.title).trim().slice(0, 200);
      if (!title) return null;
      const items = list(raw.items, (i) => (typeof i === 'string' && i.trim() ? i.trim().slice(0, 500) : null)).slice(0, 50);
      return items.length ? { type: 'addChecklist', title, items } : { type: 'addChecklist', title };
    }
    case 'archive':
      return { type: 'archive' };
    case 'comment': {
      const text = str(raw.text).trim().slice(0, 5000);
      return text ? { type: 'comment', text } : null;
    }
    default:
      return null;
  }
}

export function normalizeAutomation(raw: unknown): Automation | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id);
  const boardId = key(raw.boardId);
  const trigger = normalizeTrigger(raw.trigger);
  if (!id || !boardId || !trigger) return null;
  const createdAt = isoOr(raw.createdAt, EPOCH);
  return {
    id,
    boardId,
    enabled: bool(raw.enabled, true),
    name: str(raw.name).slice(0, 200),
    trigger,
    conditions: list(raw.conditions, normalizeCondition).slice(0, 20),
    actions: list(raw.actions, normalizeAction).slice(0, 20),
    createdAt,
    updatedAt: isoOr(raw.updatedAt, createdAt),
    createdBy: key(raw.createdBy) ?? '',
  };
}

// ------------------------------------------------------------------------------------- GitHub

export function normalizeGithubLink(raw: unknown): GitHubLink | null {
  if (!isObject(raw) || typeof raw.url !== 'string') return null;
  const parsed = parseGithubUrl(raw.url);
  if (!parsed) return null;
  const link: GitHubLink = {
    kind: parsed.kind,
    url: parsed.url,
    repo: parsed.repo,
    title: str(raw.title).slice(0, 500),
    state: oneOf(raw.state, ['open', 'draft', 'merged', 'closed', 'unknown'] as const, 'unknown'),
    updatedAt: isoOr(raw.updatedAt, EPOCH),
  };
  if (parsed.number !== undefined) link.number = parsed.number;
  if (parsed.ref !== undefined) link.ref = parsed.ref;
  if (typeof raw.author === 'string' && raw.author) link.author = raw.author.slice(0, 100);
  if (raw.review !== undefined) link.review = oneOf(raw.review, ['approved', 'changes_requested', 'commented', 'pending'] as const, 'pending');
  if (raw.checks !== undefined) link.checks = oneOf(raw.checks, ['pending', 'success', 'failure', 'neutral'] as const, 'neutral');
  if (raw.source === 'manual' || raw.source === 'auto') link.source = raw.source;
  return link;
}

/** `Card.github` : liens valides, sans doublon d'URL, 50 au plus ; `undefined` si rien. */
export function normalizeCardGithub(raw: unknown): CardGithub | undefined {
  if (!isObject(raw)) return undefined;
  const byUrl = new Map<string, GitHubLink>();
  for (const link of list(raw.links, normalizeGithubLink)) if (!byUrl.has(link.url)) byUrl.set(link.url, link);
  const links = [...byUrl.values()].slice(0, 50);
  return links.length ? { links } : undefined;
}

function normalizeRules(raw: unknown): GitHubRules {
  const rules: GitHubRules = {};
  if (!isObject(raw)) return rules;
  const opened = key(raw.prOpenedListId);
  const merged = key(raw.prMergedListId);
  const closed = key(raw.prClosedListId);
  if (opened) rules.prOpenedListId = opened;
  if (merged) rules.prMergedListId = merged;
  if (closed) rules.prClosedListId = closed;
  if (typeof raw.prMergedComplete === 'boolean') rules.prMergedComplete = raw.prMergedComplete;
  return rules;
}

export function normalizeGithubConfig(raw: unknown): GitHubBoardConfig | null {
  if (!isObject(raw)) return null;
  const id = key(raw.id) ?? key(raw.boardId);
  if (!id) return null;
  const cfg: GitHubBoardConfig = {
    id,
    boardId: id,
    repos: [...new Set(list(raw.repos, (r) => (isGithubRepo(r) ? r : null)))].slice(0, 20),
    rules: normalizeRules(raw.rules),
    updatedAt: isoOr(raw.updatedAt, EPOCH),
  };
  const lastSyncAt = iso(raw.lastSyncAt);
  if (lastSyncAt) cfg.lastSyncAt = lastSyncAt;
  if (typeof raw.lastError === 'string' && raw.lastError) cfg.lastError = raw.lastError.slice(0, 1000);
  return cfg;
}

// ------------------------------------------------------------------- champs v2 des entités v1

/** Champs v2 facultatifs d'un tableau. */
export function boardV2Fields(raw: Record<string, unknown>): { key?: string; watchers?: string[] } {
  return { ...(isBoardKey(raw.key) ? { key: raw.key } : {}), ...watchersField(raw.watchers) };
}

/** `watchers` seulement s'il est présent dans le document (absent = personne : `?? []`). */
export function watchersField(raw: unknown): { watchers?: string[] } {
  return Array.isArray(raw) ? { watchers: keys(raw) } : {};
}

/** Numéro de carte enregistré (entier ≥ 1) ou `undefined`. */
export function cardNumberField(raw: unknown): number | undefined {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 1_000_000 ? raw : undefined;
}
