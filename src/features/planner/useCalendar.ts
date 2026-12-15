import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { CalendarError, getPlatform, isPlatformReady, type CalendarAdapter, type CalendarEvent, type CalendarInfo, type CalendarStatus } from '@/platform';
import { createUnavailableCalendar } from '@/platform/calendar';

const NONE = createUnavailableCalendar();

/** L'adaptateur d'agenda de la plateforme (« indisponible » tant qu'elle n'est pas prête). */
export function calendarAdapter(): CalendarAdapter {
  return isPlatformReady() ? getPlatform().calendar : NONE;
}

/** Statut de connexion de l'agenda, à jour. */
export function useCalendarStatus(): CalendarStatus {
  const adapter = calendarAdapter();
  return useSyncExternalStore(
    useCallback((onChange: () => void) => adapter.subscribe(onChange), [adapter]),
    () => adapter.status(),
  );
}

export const toCalendarError = (e: unknown): CalendarError =>
  e instanceof CalendarError ? e : new CalendarError('unknown', 'Erreur inattendue de l’agenda. Réessayez.');

/** Agendas de l'utilisateur (une fois connecté). */
export function useCalendars(enabled: boolean): { calendars: CalendarInfo[] | null; error: CalendarError | null; reload: () => void } {
  const [calendars, setCalendars] = useState<CalendarInfo[] | null>(null);
  const [error, setError] = useState<CalendarError | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setCalendars(null);
      return undefined;
    }
    let active = true;
    setError(null);
    calendarAdapter()
      .listCalendars()
      .then((list) => active && setCalendars(list))
      .catch((e: unknown) => active && setError(toCalendarError(e)));
    return () => {
      active = false;
    };
  }, [enabled, nonce]);
  return { calendars, error, reload: useCallback(() => setNonce((n) => n + 1), []) };
}

export interface EventsState {
  events: CalendarEvent[];
  /** Aucune donnée encore (premier chargement). */
  loading: boolean;
  /** Actualisation en cours, des données sont déjà affichées. */
  refreshing: boolean;
  error: CalendarError | null;
  /** Date (ms) de production des données affichées : fraîcheur. */
  storedAt: number | null;
}

const IDLE: EventsState = { events: [], loading: false, refreshing: false, error: null, storedAt: null };
const POLL_MS = 5 * 60_000;

/**
 * Événements d'une plage, gardés à jour : abonnement d'affichage de l'adaptateur s'il en a un
 * (artifact : `watchTool`), sinon `listEvents` + actualisation toutes les 5 minutes. Les dernières
 * données valides restent affichées pendant une erreur passagère.
 */
export function useCalendarEvents(range: { start: string; end: string; calendarIds?: string[] }, enabled: boolean): EventsState & { reload: () => void } {
  const [state, setState] = useState<EventsState>(IDLE);
  const [nonce, setNonce] = useState(0);
  const ids = range.calendarIds?.join('\n');

  useEffect(() => {
    if (!enabled) {
      setState(IDLE);
      return undefined;
    }
    const adapter = calendarAdapter();
    const query = { start: range.start, end: range.end, ...(ids !== undefined ? { calendarIds: ids ? ids.split('\n') : [] } : {}) };
    if (query.calendarIds?.length === 0) {
      setState({ ...IDLE, storedAt: Date.now() });
      return undefined;
    }
    let active = true;
    setState((s) => ({ ...s, loading: s.storedAt === null, refreshing: s.storedAt !== null, error: null }));

    if (adapter.watchEvents) {
      const stop = adapter.watchEvents(query, (u) => {
        if (!active) return;
        setState({ events: u.events, loading: false, refreshing: u.revalidating === true, error: u.error ?? null, storedAt: u.error && u.events.length === 0 ? null : u.storedAt });
      });
      return () => {
        active = false;
        stop();
      };
    }

    const load = () => {
      adapter
        .listEvents(query)
        .then((events) => active && setState({ events, loading: false, refreshing: false, error: null, storedAt: Date.now() }))
        .catch((e: unknown) => active && setState((s) => ({ ...s, loading: false, refreshing: false, error: toCalendarError(e) })));
    };
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [enabled, range.start, range.end, ids, nonce]);

  return { ...state, reload: useCallback(() => setNonce((n) => n + 1), []) };
}
