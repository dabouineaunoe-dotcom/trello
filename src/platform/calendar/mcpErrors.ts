import { asMcpError } from './mcpTypes';
import { CalendarError, type CalendarErrorCode, type CalendarStatus } from './types';

/**
 * Traduction des erreurs `mcp` en `CalendarError`, code par code (jamais sur le texte du
 * message), avec l'effet sur le statut de connexion. Les textes venant du connecteur restent du
 * texte et sont tronqués.
 */

const SETTINGS = 'claude.ai : Paramètres → Connecteurs';

interface Mapping {
  code: CalendarErrorCode;
  message: string;
  /** Effet sur le statut : `error` (connexion à refaire), `unavailable` (pas d'agenda ici). */
  status?: 'error' | 'unavailable';
  /** Le refus porte sur la connexion entière seulement si l'appel était une lecture. */
  statusOnReadOnly?: boolean;
}

const UPSTREAM: Mapping = { code: 'network', message: 'Google Calendar n’a pas pu répondre. Réessayez.' };

const MAP: Record<string, Mapping> = {
  needs_reauth: { code: 'not_connected', status: 'error', message: `Votre connexion à Google Calendar a expiré. Reconnectez-la dans ${SETTINGS}.` },
  server_not_connected: { code: 'not_connected', status: 'error', message: `Google Calendar n’est pas connecté. Ajoutez ou connectez-le dans ${SETTINGS}.` },
  server_not_found: { code: 'not_connected', status: 'error', message: `Google Calendar n’est plus disponible. Vérifiez ${SETTINGS}.` },
  selection_required: { code: 'not_connected', status: 'error', message: 'Plusieurs connecteurs Google Calendar existent : choisissez-en un dans la fenêtre de claude.ai, puis réessayez.' },
  not_in_manifest: { code: 'denied', status: 'error', statusOnReadOnly: true, message: 'L’accès à votre agenda n’a pas été autorisé pour cette page.' },
  consent_required: { code: 'denied', status: 'error', statusOnReadOnly: true, message: 'L’accès à votre agenda n’a pas été autorisé. Réessayez pour qu’il vous soit redemandé.' },
  approval_required: { code: 'denied', status: 'error', statusOnReadOnly: true, message: 'Cette action attend votre approbation dans claude.ai. Réessayez pour l’accorder.' },
  blocked_by_policy: { code: 'denied', message: 'Cette action de l’agenda n’est pas disponible ici.' },
  server_unavailable: { code: 'network', message: 'Google Calendar ne répond pas pour le moment. Réessayez dans un instant.' },
  rate_limited: { code: 'network', message: 'Trop de demandes à l’agenda. Patientez quelques secondes puis réessayez.' },
  upstream_error: UPSTREAM,
  cancelled: { code: 'network', message: 'L’opération a été annulée.' },
  response_too_large: { code: 'unknown', message: 'Trop d’événements sur cette période : affichez une plage plus courte.' },
  bad_request: { code: 'unknown', message: 'La demande envoyée à l’agenda est invalide.' },
  transform_error: { code: 'unknown', message: 'La demande envoyée à l’agenda est invalide.' },
  self_only: { code: 'unknown', message: 'La demande envoyée à l’agenda est invalide.' },
  not_granted: { code: 'unavailable', status: 'unavailable', message: 'L’agenda n’est pas disponible dans cette vue.' },
  capability_disabled: { code: 'unavailable', status: 'unavailable', message: 'L’agenda n’est pas disponible dans cette vue.' },
  capability_removed: { code: 'unavailable', status: 'unavailable', message: 'L’agenda n’est pas disponible dans cette vue.' },
  held_export: { code: 'unavailable', status: 'unavailable', message: 'Les connecteurs ne sont pas disponibles sur cette page pour vous.' },
  user_changed: { code: 'unavailable', status: 'unavailable', message: 'Le compte connecté a changé : la page va se recharger.' },
};

const clip = (text: string, max = 180): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export interface MappedError {
  error: CalendarError;
  /** Nouveau statut à publier, s'il y a lieu. */
  status?: CalendarStatus;
}

/**
 * @param read  l'appel était une lecture (les refus de consentement touchent alors toute la connexion)
 * @param write l'appel était une écriture : un échec ambigu peut avoir abouti malgré tout
 */
export function mapMcpError(e: unknown, { read = false, write = false }: { read?: boolean; write?: boolean } = {}): MappedError {
  if (e instanceof CalendarError) return { error: e };
  const mcp = asMcpError(e);
  if (!mcp) return { error: new CalendarError('unknown', 'Erreur inattendue de l’agenda. Réessayez.') };

  if (mcp.code === 'tool_error') {
    const detail = mcp.message.trim();
    return { error: new CalendarError('unknown', detail ? `Google Calendar a refusé l’opération : ${clip(detail)}` : 'Google Calendar a refusé l’opération.') };
  }

  const mapping = MAP[mcp.code] ?? UPSTREAM;
  let message = mapping.message;
  if (mcp.code === 'held_export' && mcp.message.trim()) message = clip(mcp.message.trim(), 240);
  if (write && (mcp.code === 'server_unavailable' || mcp.code === 'upstream_error' || mcp.code === 'cancelled')) {
    message = 'La réponse de Google Calendar n’est pas arrivée : l’opération a peut-être abouti. Actualisez avant de réessayer.';
  }
  const error = new CalendarError(mapping.code, message, mcp.retryable === true && !write);
  const touchesStatus = mapping.status !== undefined && (!mapping.statusOnReadOnly || read);
  if (!touchesStatus) return { error };
  const status: CalendarStatus = mapping.status === 'unavailable' ? { state: 'unavailable', reason: message } : { state: 'error', message };
  return { error, status };
}

/** Codes après lesquels les données affichées doivent être retirées (refus d'accès). */
export const RETRACT_CODES = new Set(['needs_reauth', 'server_not_connected', 'blocked_by_policy', 'approval_required', 'not_in_manifest', 'consent_required', 'selection_required', 'held_export', 'not_granted', 'user_changed']);
