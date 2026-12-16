/** Sélecteurs v2 (SPEC §8 à §11), mémoïsés comme ceux de `selectors.ts`. */
import { EMPTY, keyed, memo } from '../memo';
import type { AppState } from '../state';
import { formatCardRef, parseCardRef } from '@/lib/numbering';
import { canViewBoard } from '@/lib/permissions';
import type { WorkspaceRow } from '@/lib/workspace';
import type { AppNotification, Automation, Board, Card, EmailSubscription, GitHubBoardConfig, ID } from '@/types';

// ---------------------------------------------------------------------------- notifications

/** Notifications de l'utilisateur courant (types choisis dans ses préférences), récentes d'abord. */
const myNotifications = memo(
  (notifications: AppState['notifications'], boards: AppState['boards'], me: string, inApp: readonly string[]): readonly AppNotification[] => {
    if (!me) return EMPTY;
    const out = Object.values(notifications).filter((n) => {
      const board = boards[n.boardId];
      return n.userId === me && inApp.includes(n.type) && (!board || canViewBoard(board, me));
    });
    return out.length ? out.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || (a.id < b.id ? 1 : -1)) : EMPTY;
  },
);
export const selectNotifications = (s: AppState): readonly AppNotification[] =>
  myNotifications(s.notifications, s.boards, s.me.id, s.prefs.notifications.inApp);

const unreadOf = memo((all: readonly AppNotification[]): readonly AppNotification[] => {
  const out = all.filter((n) => !n.read);
  return out.length ? out : EMPTY;
});
export const selectUnreadNotifications = (s: AppState): readonly AppNotification[] => unreadOf(selectNotifications(s));
export const selectUnreadCount = (s: AppState): number => selectUnreadNotifications(s).length;

export const selectCardNotifications = keyed(
  (s) => [selectNotifications(s)],
  (s, cardId) => selectNotifications(s).filter((n) => n.cardId === cardId),
);

export interface NotificationGroup {
  /** `''` : notifications sans carte. */
  cardId: ID;
  boardId: ID;
  notifications: AppNotification[];
  unread: number;
  /** Date de la plus récente. */
  latestAt: string;
}

/** Notifications regroupées par carte (panneau de la cloche), groupe le plus récent d'abord. */
function groupsOf(all: readonly AppNotification[], unreadOnly: boolean): readonly NotificationGroup[] {
  const groups = new Map<string, NotificationGroup>();
  for (const n of all) {
    if (unreadOnly && n.read) continue;
    const key = n.cardId ?? '';
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { cardId: key, boardId: n.boardId, notifications: [], unread: 0, latestAt: n.createdAt }));
    g.notifications.push(n);
    if (!n.read) g.unread += 1;
  }
  return groups.size ? [...groups.values()] : EMPTY;
}
const groupsAll = memo((all: readonly AppNotification[]) => groupsOf(all, false));
const groupsUnread = memo((all: readonly AppNotification[]) => groupsOf(all, true));
export const selectNotificationGroups = (s: AppState, unreadOnly = false): readonly NotificationGroup[] =>
  unreadOnly ? groupsUnread(selectNotifications(s)) : groupsAll(selectNotifications(s));

// ---------------------------------------------------------------------- abonnement e-mail

export const selectEmailSubscription = (s: AppState): EmailSubscription | undefined => (s.me.id ? s.subscriptions[s.me.id] : undefined);

// ---------------------------------------------------------------------------- automatisations

export const selectBoardAutomations = keyed(
  (s) => [s.automations],
  (s, boardId) =>
    Object.values(s.automations)
      .filter((a): a is Automation => a.boardId === boardId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || (a.id < b.id ? -1 : 1)),
);

// ------------------------------------------------------------------------------------- GitHub

export const selectGithubConfig = (s: AppState, boardId: ID | undefined): GitHubBoardConfig | undefined =>
  boardId ? s.github[boardId] : undefined;

/** Préfixe du tableau (enregistré ou dérivé) ; `''` si inconnu. */
export function boardKey(board: Pick<Board, 'key'> | undefined): string {
  return board?.key ?? '';
}
/** Numéro de la carte (enregistré ou dérivé) ; `undefined` si pas encore connu. */
export function cardNumber(card: Pick<Card, 'number'> | undefined): number | undefined {
  return card?.number;
}

/** Référence courte `KEY-12` d'une carte visible, ou `undefined`. */
export function selectCardRef(s: AppState, cardId: ID | undefined): string | undefined {
  const card = cardId ? s.cards[cardId] : undefined;
  const board = card ? s.boards[card.boardId] : undefined;
  if (!card || !board || !canViewBoard(board, s.me.id) || !board.key || card.number === undefined) return undefined;
  return formatCardRef(board.key, card.number);
}

/** Carte visible désignée par une référence `KEY-12` (insensible à la casse), ou `undefined`. */
export function selectCardByRef(s: AppState, ref: string): Card | undefined {
  const parsed = parseCardRef(ref);
  if (!parsed) return undefined;
  const board = Object.values(s.boards).find((b) => b.key === parsed.key && canViewBoard(b, s.me.id));
  if (!board) return undefined;
  return Object.values(s.cards).find((c) => c.boardId === board.id && c.number === parsed.number);
}

// ------------------------------------------------------------------------------------- suivi

export function selectIsWatchingCard(s: AppState, cardId: ID): boolean {
  return s.me.id !== '' && (s.cards[cardId]?.watchers.includes(s.me.id) ?? false);
}
export function selectIsWatchingList(s: AppState, listId: ID): boolean {
  return s.me.id !== '' && (s.lists[listId]?.watchers?.includes(s.me.id) ?? false);
}
export function selectIsWatchingBoard(s: AppState, boardId: ID): boolean {
  return s.me.id !== '' && (s.boards[boardId]?.watchers?.includes(s.me.id) ?? false);
}
/** La carte est-elle suivie par l'utilisateur, directement ou par sa liste / son tableau ? */
export function selectWatchSource(s: AppState, cardId: ID): 'card' | 'list' | 'board' | null {
  const card = s.cards[cardId];
  if (!card || !s.me.id) return null;
  if (card.watchers.includes(s.me.id)) return 'card';
  if (selectIsWatchingList(s, card.listId)) return 'list';
  if (selectIsWatchingBoard(s, card.boardId)) return 'board';
  return null;
}

// ------------------------------------------------------------------------ espace de travail

/**
 * Toutes les cartes visibles (tableaux ouverts visibles, listes et cartes non archivées, hors
 * modèles), avec leur tableau et leur liste — base de l'Espace de travail (Table, Calendrier)
 * et de « Mes cartes ». Ordre : tableau, liste, position.
 */
const workspaceRows = memo(
  (cards: AppState['cards'], lists: AppState['lists'], boards: AppState['boards'], me: string): readonly WorkspaceRow[] => {
    const rows: WorkspaceRow[] = [];
    for (const card of Object.values(cards)) {
      if (card.archived || card.isTemplate) continue;
      const board = boards[card.boardId];
      const list = lists[card.listId];
      if (!board || !list || board.closed || list.archived || !canViewBoard(board, me)) continue;
      rows.push({ card, board, list });
    }
    rows.sort(
      (a, b) =>
        a.board.title.localeCompare(b.board.title, 'fr', { sensitivity: 'base' }) ||
        a.board.id.localeCompare(b.board.id) ||
        a.list.pos - b.list.pos ||
        a.card.pos - b.card.pos,
    );
    return rows.length ? rows : EMPTY;
  },
);
export const selectWorkspaceRows = (s: AppState): readonly WorkspaceRow[] => workspaceRows(s.cards, s.lists, s.boards, s.me.id);

const myRows = memo((rows: readonly WorkspaceRow[], me: string): readonly WorkspaceRow[] => {
  const out = me ? rows.filter((r) => r.card.memberIds.includes(me)) : [];
  return out.length ? out : EMPTY;
});
/** Cartes visibles assignées à l'utilisateur courant, avec tableau et liste. */
export const selectMyCardRows = (s: AppState): readonly WorkspaceRow[] => myRows(selectWorkspaceRows(s), s.me.id);
