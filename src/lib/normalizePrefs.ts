/** Assainissement des préférences utilisateur (voir `normalize`). */
import { DEFAULT_PREFS } from './factories';
import { isSafeKey } from './ids';
import { bool, EPOCH, iso, isObject, isoOr, key, keys, list, oneOf, str } from './sanitize';
import { isNotificationType } from './normalizeV2';
import { BACKGROUND_MOTIONS } from '@/types';
import type { InboxItem, UserPrefs } from '@/types';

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
    collapsedListIds: keys(raw.collapsedListIds).slice(0, 500),
    backgroundMotion: oneOf(raw.backgroundMotion, BACKGROUND_MOTIONS, DEFAULT_PREFS.backgroundMotion),
    autoWatch: bool(raw.autoWatch, DEFAULT_PREFS.autoWatch),
    notifications: {
      inApp:
        isObject(raw.notifications) && Array.isArray(raw.notifications.inApp)
          ? [...new Set(list(raw.notifications.inApp, (t) => (isNotificationType(t) ? t : null)))]
          : [...DEFAULT_PREFS.notifications.inApp],
    },
    emailOptIn: bool(raw.emailOptIn),
  };
  if (typeof planner.defaultCalendarId === 'string') prefs.planner.defaultCalendarId = planner.defaultCalendarId;
  return prefs;
}

