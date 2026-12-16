import { DEFAULT_BACKGROUND } from './backgrounds';
import { nowISO } from './dates';
import { newId } from './ids';
import { NOTIFICATION_TYPES } from '@/types';
import type { Board, Card, CardFilter, Label, LabelColor, List, MemberId, UserPrefs } from '@/types';

/** Étiquettes posées sur tout nouveau tableau (sans nom, comme une palette prête à l'emploi). */
const DEFAULT_LABEL_COLORS: LabelColor[] = ['green', 'yellow', 'orange', 'red', 'purple', 'blue'];

export function makeDefaultLabels(): Label[] {
  return DEFAULT_LABEL_COLORS.map((color) => ({ id: newId(), name: '', color, shade: 'base' }));
}

export function makeBoard(init: Partial<Board> & { title: string; ownerId: MemberId }): Board {
  const now = nowISO();
  return {
    id: newId(),
    description: '',
    background: DEFAULT_BACKGROUND,
    visibility: 'workspace',
    closed: false,
    createdAt: now,
    updatedAt: now,
    labels: makeDefaultLabels(),
    customFields: [],
    roles: init.ownerId ? { [init.ownerId]: 'admin' } : {},
    memberIds: init.ownerId ? [init.ownerId] : [],
    ...init,
  };
}

export function makeList(init: Partial<List> & { boardId: string; title: string; pos: number }): List {
  return { id: newId(), archived: false, collapsed: false, ...init };
}

export function makeCard(
  init: Partial<Card> & { boardId: string; listId: string; title: string; pos: number; createdBy: MemberId },
): Card {
  const now = nowISO();
  return {
    id: newId(),
    description: '',
    labelIds: [],
    memberIds: [],
    dueComplete: false,
    checklists: [],
    attachments: [],
    comments: [],
    customFieldValues: {},
    linkedCardIds: [],
    archived: false,
    isTemplate: false,
    watchers: [],
    createdAt: now,
    updatedAt: now,
    ...init,
  };
}

export const DEFAULT_PREFS: UserPrefs = {
  theme: 'system',
  starredBoardIds: [],
  recentBoardIds: [],
  sidebarOpen: true,
  inbox: { items: [] },
  labelsExpanded: false,
  boardViews: {},
  planner: { open: false, range: 'week', hiddenCalendarIds: [] },
  calendarOverlay: false,
  collapsedListIds: [],
  backgroundMotion: 'on',
  autoWatch: true,
  notifications: { inApp: [...NOTIFICATION_TYPES] },
  emailOptIn: false,
};

export const EMPTY_FILTER: CardFilter = {
  keyword: '',
  memberIds: [],
  noMember: false,
  labelIds: [],
  noLabel: false,
  due: [],
  completion: 'all',
};
