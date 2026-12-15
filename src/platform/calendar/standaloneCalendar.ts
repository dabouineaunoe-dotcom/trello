import { CALENDAR_API, USERINFO_API, httpError, loadGis, requestToken, type GoogleOAuth2 } from './googleApi';
import { extractList, isObj, mergeEvents, nextPageToken, normalizeGoogleCalendars, normalizeGoogleEvent } from './googleNormalize';
import { createUnavailableCalendar } from './unavailable';
import {
  CalendarError,
  type CalendarAdapter,
  type CalendarEvent,
  type CalendarEventInput,
  type CalendarInfo,
  type CalendarStatus,
} from './types';

export interface GoogleProfile {
  name?: string;
  email?: string;
  picture?: string;
}

export interface StandaloneCalendarOptions {
  /** Défaut : `import.meta.env.VITE_GOOGLE_CLIENT_ID`. */
  clientId?: string;
  fetch?: typeof fetch;
  loadGis?: () => Promise<GoogleOAuth2>;
  /** Profil Google après connexion (alimente l'identité locale). */
  onProfile?: (profile: GoogleProfile) => void;
  retryDelay?: () => number;
}

const MAX_PAGES = 4;
const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);

/** Corps REST d'un événement Google à partir de nos champs (seuls les champs fournis). */
function toGoogleBody(input: Partial<CalendarEventInput>): Record<string, unknown> {
  const when = (iso: string, allDay: boolean) => {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return allDay ? { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` } : { dateTime: d.toISOString() };
  };
  const allDay = input.allDay ?? false;
  return {
    ...(input.title !== undefined ? { summary: input.title } : {}),
    ...(input.start ? { start: when(input.start, allDay) } : {}),
    ...(input.end ? { end: when(input.end, allDay) } : {}),
    ...(input.location !== undefined ? { location: input.location } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
  };
}

/**
 * Agenda autonome : Google Identity Services (portée `calendar.events` + profil) et API REST
 * Calendar v3. Le script GIS n'est chargé que dans `connect()`, sur un geste de l'utilisateur.
 * Le jeton reste en mémoire (jamais persisté) : il faut se reconnecter après un rechargement.
 */
export function createStandaloneCalendar(options: StandaloneCalendarOptions = {}): CalendarAdapter {
  const envId: unknown = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const clientId = options.clientId ?? (typeof envId === 'string' ? envId.trim() : '');
  if (!clientId) {
    return createUnavailableCalendar('Agenda Google non configuré : renseignez VITE_GOOGLE_CLIENT_ID (voir src/platform/calendar/README.md).');
  }
  const doFetch = options.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
  const gis = options.loadGis ?? loadGis;
  const retryDelay = options.retryDelay ?? (() => 500 + Math.random() * 800);
  let status: CalendarStatus = { state: 'disconnected' };
  let token: { token: string; expiresAt: number } | null = null;
  let calendars: CalendarInfo[] | null = null;
  const listeners = new Set<(s: CalendarStatus) => void>();

  const setStatus = (next: CalendarStatus): void => {
    status = next;
    for (const l of listeners) l(next);
  };
  const expire = (message: string): CalendarError => {
    token = null;
    calendars = null;
    setStatus({ state: 'error', message });
    return new CalendarError('not_connected', message);
  };

  async function call(method: string, url: string, body?: unknown): Promise<unknown> {
    if (!token || status.state !== 'connected') throw new CalendarError('not_connected', 'Agenda non connecté.');
    if (Date.now() > token.expiresAt) throw expire('Votre session Google a expiré. Reconnectez votre agenda.');
    let response: Response;
    try {
      response = await doFetch(url, {
        method,
        headers: { Authorization: `Bearer ${token.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw new CalendarError('network', 'Impossible de joindre Google. Vérifiez votre connexion.', true);
    }
    if (!response.ok) {
      const error = await httpError(response);
      if (error.code === 'not_connected') throw expire(error.message);
      throw error;
    }
    if (response.status === 204) return undefined;
    return response.json().catch(() => undefined);
  }
  /** Lecture : une seule nouvelle tentative pour une erreur passagère. */
  async function read(url: string): Promise<unknown> {
    try {
      return await call('GET', url);
    } catch (e) {
      if (!(e instanceof CalendarError) || !e.retryable) throw e;
      await new Promise((r) => setTimeout(r, retryDelay()));
      return call('GET', url);
    }
  }

  async function fetchCalendars(): Promise<CalendarInfo[]> {
    const items: unknown[] = [];
    let pageToken: string | undefined;
    try {
      for (let page = 0; page < MAX_PAGES; page++) {
        const payload = await read(`${CALENDAR_API}/users/me/calendarList?maxResults=250${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`);
        items.push(...extractList(payload, ['items']));
        pageToken = nextPageToken(payload);
        if (!pageToken) break;
      }
    } catch (e) {
      // La portée `calendar.events` seule ne liste pas toujours les agendas : agenda principal.
      if (!(e instanceof CalendarError) || e.code !== 'denied') throw e;
      items.push({ id: 'primary', summary: 'Mon agenda', primary: true, accessRole: 'owner' });
    }
    calendars = normalizeGoogleCalendars(items);
    return calendars;
  }

  const eventUrl = (calendarId: string, eventId?: string) =>
    `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events${eventId ? `/${encodeURIComponent(eventId)}` : ''}`;
  const parse = (payload: unknown, calendarId: string): CalendarEvent => {
    const event = normalizeGoogleEvent(payload, calendarId);
    if (!event) throw new CalendarError('unknown', 'Google a répondu sans l’événement : actualisez pour le voir.');
    return event;
  };

  return {
    kind: 'google',
    status: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async connect() {
      setStatus({ state: 'connecting' });
      try {
        token = await requestToken(await gis(), clientId);
        setStatus({ state: 'connected' });
        const profile = await call('GET', USERINFO_API).catch(() => undefined);
        if (isObj(profile)) {
          const info: GoogleProfile = {};
          const name = str(profile.name);
          const email = str(profile.email);
          const picture = str(profile.picture);
          if (name) info.name = name;
          if (email) info.email = email;
          if (picture?.startsWith('https://')) info.picture = picture;
          if (email) setStatus({ state: 'connected', account: email });
          options.onProfile?.(info);
        }
      } catch (e) {
        token = null;
        setStatus({ state: 'error', message: e instanceof CalendarError ? e.message : 'La connexion Google a échoué. Réessayez.' });
      }
      return status;
    },
    disconnect() {
      const current = token?.token;
      token = null;
      calendars = null;
      setStatus({ state: 'disconnected' });
      if (current) window.google?.accounts?.oauth2?.revoke?.(current);
      return Promise.resolve();
    },
    async listCalendars() {
      return (calendars ?? (await fetchCalendars())).map((c) => ({ ...c }));
    },
    async listEvents(range) {
      const ids = range.calendarIds ?? (calendars ?? (await fetchCalendars())).map((c) => c.id);
      const groups = await Promise.all(
        ids.map(async (calendarId) => {
          const events: CalendarEvent[] = [];
          let pageToken: string | undefined;
          for (let page = 0; page < MAX_PAGES; page++) {
            const query = new URLSearchParams({ timeMin: range.start, timeMax: range.end, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' });
            if (pageToken) query.set('pageToken', pageToken);
            const payload = await read(`${eventUrl(calendarId)}?${query.toString()}`);
            for (const raw of extractList(payload, ['items'])) {
              const event = normalizeGoogleEvent(raw, calendarId);
              if (event) events.push(event);
            }
            pageToken = nextPageToken(payload);
            if (!pageToken) break;
          }
          return events;
        }),
      );
      return mergeEvents(groups, range);
    },
    async createEvent(input) {
      return parse(await call('POST', eventUrl(input.calendarId), toGoogleBody(input)), input.calendarId);
    },
    async updateEvent(calendarId, eventId, patch) {
      const { calendarId: target, ...rest } = patch;
      let home = calendarId;
      if (target && target !== calendarId) {
        await call('POST', `${eventUrl(calendarId, eventId)}/move?destination=${encodeURIComponent(target)}`);
        home = target;
      }
      if (rest.allDay !== undefined && (!rest.start || !rest.end)) {
        throw new CalendarError('unknown', 'Indiquez le début et la fin pour changer le type de journée.');
      }
      return parse(await call('PATCH', eventUrl(home, eventId), toGoogleBody(rest)), home);
    },
    async deleteEvent(calendarId, eventId) {
      await call('DELETE', eventUrl(calendarId, eventId));
    },
  };
}
