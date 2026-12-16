/** Actions v2 (SPEC §8 à §12), fusionnées dans `actions` (voir `store/actions.ts`). */
import type { Ctx, Data } from '../state';
import { toggleCardMember } from '../logic/cardFields';
import { commit, getStoreIdentity, useStore } from '../store';
import * as auto from './logicAutomations';
import * as notif from './logicNotifications';
import * as subs from './logicSubscriptions';
import type { EmailMode, ID, NotificationType } from '@/types';

type Logic<A extends unknown[], R> = (d: Data, ctx: Ctx, ...args: A) => R;

/** Lie une fonction métier v2 au store. `quiet` : sans effets (lecture de notifications…). */
function bind<A extends unknown[], R>(fn: Logic<A, R>, options: { undo?: string; quiet?: boolean } = {}): (...args: A) => R | undefined {
  return (...args) =>
    commit((d, ctx) => fn(d, ctx, ...args), { ...(options.undo ? { undo: options.undo } : {}), ...(options.quiet ? { skipEffects: true } : {}) });
}

/**
 * Active les alertes e-mail. L'adresse vient de l'identité (`user.me().email`, scope `email`
 * déclaré par la page) ; `email` explicite en repli (mode autonome, adresse absente).
 */
async function subscribeEmail(input: { mode: EmailMode; types?: readonly NotificationType[]; email?: string }): Promise<subs.SubscribeResult> {
  let email = input.email?.trim() ?? '';
  const identity = getStoreIdentity();
  if (!email && identity?.email) {
    try {
      email = (await identity.email()) ?? '';
    } catch {
      email = '';
    }
  }
  const result = commit((d, ctx) => subs.subscribeEmail(d, ctx, { email, mode: input.mode, ...(input.types ? { types: input.types } : {}) }), {
    skipEffects: true,
  });
  return result ?? { ok: false, reason: 'unavailable' };
}

export const actionsV2 = {
  // ------------------------------------------------------------------- suivi, assignation
  /** « M'assigner » en un clic (même règle que `toggleCardMember`). */
  assignMe: (cardId: ID, on = true) => commit((d, ctx) => toggleCardMember(d, ctx, cardId, useStore.getState().me.id, on)),
  toggleListWatch: bind(notif.toggleListWatch),
  toggleBoardWatch: bind(notif.toggleBoardWatch),
  setAutoWatch: bind(notif.setAutoWatch),
  setInAppNotificationTypes: bind(notif.setInAppNotificationTypes),
  setEmailOptIn: bind(notif.setEmailOptIn),

  // ------------------------------------------------------------------------ notifications
  markNotificationRead: bind(notif.markNotificationRead, { quiet: true }),
  markAllNotificationsRead: bind(notif.markAllNotificationsRead, { quiet: true }),
  deleteNotification: bind(notif.deleteNotification, { quiet: true, undo: 'Notification supprimée' }),

  // ------------------------------------------------------------------- abonnements e-mail
  subscribeEmail,
  updateEmailSubscription: bind(subs.updateEmailSubscription, { quiet: true }),
  unsubscribeEmail: bind(subs.unsubscribeEmail, { quiet: true }),

  // ---------------------------------------------------------------------- automatisations
  createAutomation: bind(auto.createAutomation),
  updateAutomation: bind(auto.updateAutomation),
  setAutomationEnabled: bind(auto.setAutomationEnabled),
  deleteAutomation: bind(auto.deleteAutomation, { undo: 'Règle supprimée' }),

  // ------------------------------------------------------------------------------- GitHub
  linkGithubUrl: bind(auto.linkGithubUrl),
  unlinkGithub: bind(auto.unlinkGithub, { undo: 'Lien GitHub retiré' }),
  setGithubConfig: bind(auto.setGithubConfig),
  setBoardKey: bind(auto.setBoardKey),
} as const;

export type { AutomationInput, AutomationPatch, GithubConfigPatch, GithubLinkResult } from './logicAutomations';
export type { SubscribeEmailInput, SubscribeResult } from './logicSubscriptions';
