/** Actions v2 : notifications, suivi de liste / tableau, préférences de notification (SPEC §9). */
import type { Ctx, Data } from '../state';
import { allow, allowList, toggleIn } from '../logic/helpers';
import { NOTIFICATION_TYPES, type ID, type NotificationType } from '@/types';

/** Au-delà, les notifications LUES les plus anciennes de l'utilisateur sont supprimées. */
export const MAX_READ_NOTIFICATIONS = 100;
/** Les notifications lues de plus de 30 jours sont supprimées lors d'un marquage. */
export const READ_RETENTION_MS = 30 * 86_400_000;

function mine(d: Data, ctx: Ctx): ID[] {
  return Object.values(d.notifications)
    .filter((n) => n.userId === ctx.me)
    .map((n) => n.id);
}

/**
 * Élagage (25 000 documents par artifact) : seulement sur action de l'utilisateur, jamais au
 * chargement, et seulement ses propres notifications déjà lues.
 */
function prune(d: Data, ctx: Ctx): void {
  const now = Date.parse(ctx.now);
  const read = mine(d, ctx)
    .map((id) => d.notifications[id])
    .filter((n): n is NonNullable<typeof n> => n !== undefined && n.read)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  read.forEach((n, i) => {
    if (i >= MAX_READ_NOTIFICATIONS || now - Date.parse(n.createdAt) > READ_RETENTION_MS) delete d.notifications[n.id];
  });
}

/** Marque une de SES notifications lue (ou non lue). */
export function markNotificationRead(d: Data, ctx: Ctx, notificationId: ID, read = true): void {
  const n = d.notifications[notificationId];
  if (!n || n.userId !== ctx.me || n.read === read) return;
  n.read = read;
  prune(d, ctx);
}

/** Marque lues toutes ses notifications, ou seulement celles d'une carte / d'un tableau. */
export function markAllNotificationsRead(d: Data, ctx: Ctx, scope: { cardId?: ID; boardId?: ID } = {}): number {
  let count = 0;
  for (const id of mine(d, ctx)) {
    const n = d.notifications[id];
    if (!n || n.read) continue;
    if (scope.cardId && n.cardId !== scope.cardId) continue;
    if (scope.boardId && n.boardId !== scope.boardId) continue;
    n.read = true;
    count += 1;
  }
  if (count > 0) prune(d, ctx);
  return count;
}

/** Supprime une de SES notifications. */
export function deleteNotification(d: Data, ctx: Ctx, notificationId: ID): void {
  const n = d.notifications[notificationId];
  if (n && n.userId === ctx.me) delete d.notifications[notificationId];
}

/** Suivre / ne plus suivre toutes les cartes d'une liste (droit `comment`). */
export function toggleListWatch(d: Data, ctx: Ctx, listId: ID, on?: boolean): void {
  if (!ctx.me || !allowList(d, ctx, listId, 'comment')) return;
  const list = d.lists[listId];
  if (!list) return;
  const watchers = [...(list.watchers ?? [])];
  const want = toggleIn(watchers, ctx.me, on);
  if (want !== (list.watchers ?? []).includes(ctx.me)) list.watchers = watchers;
}

/** Suivre / ne plus suivre tout le tableau (droit `comment`). */
export function toggleBoardWatch(d: Data, ctx: Ctx, boardId: ID, on?: boolean): void {
  if (!ctx.me || !allow(d, ctx, boardId, 'comment')) return;
  const board = d.boards[boardId];
  if (!board) return;
  const watchers = [...(board.watchers ?? [])];
  const want = toggleIn(watchers, ctx.me, on);
  if (want !== (board.watchers ?? []).includes(ctx.me)) board.watchers = watchers;
}

// --------------------------------------------------------------------------------- préférences

export function setAutoWatch(d: Data, _ctx: Ctx, enabled: boolean): void {
  d.prefs.autoWatch = enabled;
}

/** Types affichés dans la cloche (les inconnus sont ignorés). */
export function setInAppNotificationTypes(d: Data, _ctx: Ctx, types: readonly NotificationType[]): void {
  d.prefs.notifications.inApp = NOTIFICATION_TYPES.filter((t) => types.includes(t));
}

export function setEmailOptIn(d: Data, _ctx: Ctx, optIn: boolean): void {
  d.prefs.emailOptIn = optIn;
}
