/**
 * Alertes e-mail (SPEC §9) : consentement enregistré dans `subscriptions/{userId}`. L'envoi est
 * fait hors de la page par la tâche planifiée (au plus une fois par heure).
 */
import type { Ctx, Data } from '../state';
import { isEmail } from '@/lib/normalizeV2';
import { NOTIFICATION_TYPES, type EmailMode, type EmailSubscription, type NotificationType } from '@/types';

export interface SubscribeEmailInput {
  email: string;
  mode: EmailMode;
  /** Défaut : tous les types. */
  types?: readonly NotificationType[];
}

export type SubscribeResult = { ok: true } | { ok: false; reason: 'no_identity' | 'no_email' | 'invalid_email' | 'unavailable' };

/** Crée ou met à jour SON abonnement (activé). */
export function subscribeEmail(d: Data, ctx: Ctx, input: SubscribeEmailInput): SubscribeResult {
  if (!ctx.me) return { ok: false, reason: 'no_identity' };
  const email = input.email.trim();
  if (!email) return { ok: false, reason: 'no_email' };
  if (!isEmail(email)) return { ok: false, reason: 'invalid_email' };
  const types = input.types ? NOTIFICATION_TYPES.filter((t) => input.types?.includes(t)) : [...NOTIFICATION_TYPES];
  const current = d.subscriptions[ctx.me];
  const sub: EmailSubscription = {
    id: ctx.me,
    userId: ctx.me,
    email,
    mode: input.mode === 'hourly' ? 'hourly' : 'daily',
    types,
    enabled: true,
    updatedAt: ctx.now,
    ...(current?.lastSentAt ? { lastSentAt: current.lastSentAt } : {}),
  };
  d.subscriptions[ctx.me] = sub;
  d.prefs.emailOptIn = true;
  return { ok: true };
}

/** Modifie le mode ou les types de SON abonnement existant. */
export function updateEmailSubscription(d: Data, ctx: Ctx, patch: { mode?: EmailMode; types?: readonly NotificationType[] }): void {
  const sub = d.subscriptions[ctx.me];
  if (!sub) return;
  if (patch.mode) sub.mode = patch.mode === 'hourly' ? 'hourly' : 'daily';
  if (patch.types) sub.types = NOTIFICATION_TYPES.filter((t) => patch.types?.includes(t));
  sub.updatedAt = ctx.now;
}

/** Retire le consentement : le document (et donc l'adresse) est supprimé. */
export function unsubscribeEmail(d: Data, ctx: Ctx): void {
  if (d.subscriptions[ctx.me]) delete d.subscriptions[ctx.me];
  d.prefs.emailOptIn = false;
}
