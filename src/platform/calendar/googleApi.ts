import { CalendarError } from './types';

/**
 * Accès bas niveau à Google en mode autonome : chargement du script Google Identity Services
 * (uniquement sur demande, jamais en artifact), jeton OAuth et appels REST Calendar v3.
 */

export const GIS_SRC = 'https://accounts.google.com/gsi/client';
export const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
export const USERINFO_API = 'https://www.googleapis.com/oauth2/v3/userinfo';
export const GOOGLE_SCOPES = ['https://www.googleapis.com/auth/calendar.events', 'openid', 'profile', 'email'].join(' ');

export interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

export interface TokenClient {
  requestAccessToken(overrides?: { prompt?: string }): void;
}

export interface GoogleOAuth2 {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }): TokenClient;
  revoke?(token: string, done?: () => void): void;
}

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

let gisPromise: Promise<GoogleOAuth2> | null = null;

/** Charge le script GIS une seule fois (appelé seulement depuis `connect()`, sur un clic). */
export function loadGis(): Promise<GoogleOAuth2> {
  const ready = window.google?.accounts?.oauth2;
  if (ready) return Promise.resolve(ready);
  gisPromise ??= new Promise<GoogleOAuth2>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.onload = () => {
      const oauth2 = window.google?.accounts?.oauth2;
      if (oauth2) resolve(oauth2);
      else reject(new CalendarError('network', 'Le service de connexion Google n’a pas pu être chargé.', true));
    };
    script.onerror = () => {
      gisPromise = null;
      reject(new CalendarError('network', 'Impossible de joindre Google. Vérifiez votre connexion puis réessayez.', true));
    };
    document.head.appendChild(script);
  });
  return gisPromise;
}

/** Ouvre le consentement Google et renvoie un jeton d'accès. */
export function requestToken(oauth2: GoogleOAuth2, clientId: string): Promise<{ token: string; expiresAt: number }> {
  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_SCOPES,
      callback: (response) => {
        if (response.error || !response.access_token) {
          const denied = response.error === 'access_denied';
          reject(new CalendarError(denied ? 'denied' : 'unknown', denied ? 'Accès à l’agenda refusé. Vous pouvez réessayer.' : 'La connexion Google a échoué. Réessayez.'));
          return;
        }
        const seconds = Number(response.expires_in) || 3600;
        resolve({ token: response.access_token, expiresAt: Date.now() + (seconds - 60) * 1000 });
      },
      error_callback: (error) => {
        const closed = error.type === 'popup_closed';
        reject(new CalendarError('denied', closed ? 'Fenêtre de connexion fermée avant la fin. Réessayez.' : 'La fenêtre de connexion Google n’a pas pu s’ouvrir. Autorisez les fenêtres surgissantes puis réessayez.'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

/** Erreur REST → `CalendarError`. */
export async function httpError(response: Response): Promise<CalendarError> {
  let reason = '';
  try {
    const body: unknown = await response.json();
    const err = typeof body === 'object' && body !== null ? (body as { error?: { errors?: { reason?: string }[] } }).error : undefined;
    reason = err?.errors?.[0]?.reason ?? '';
  } catch {
    /* corps illisible */
  }
  const { status } = response;
  if (status === 401) return new CalendarError('not_connected', 'Votre session Google a expiré. Reconnectez votre agenda.');
  if (status === 429 || (status === 403 && /rateLimit/i.test(reason))) return new CalendarError('network', 'Trop de demandes à Google. Patientez un instant.', true);
  if (status === 403) return new CalendarError('denied', 'Google refuse cette opération sur cet agenda.');
  if (status === 404 || status === 410) return new CalendarError('not_found', 'Événement ou agenda introuvable.');
  if (status >= 500) return new CalendarError('network', 'Google Agenda ne répond pas pour le moment. Réessayez.', true);
  return new CalendarError('unknown', 'Google Agenda a refusé la demande.');
}
