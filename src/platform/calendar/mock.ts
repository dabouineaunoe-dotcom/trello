import { addDays, addHours, startOfDay, startOfWeek } from 'date-fns';
import {
  CalendarError,
  extractCardId,
  type CalendarAdapter,
  type CalendarEvent,
  type CalendarEventInput,
  type CalendarInfo,
  type CalendarStatus,
} from './types';
import { newId } from '@/lib/ids';

export interface MockCalendarOptions {
  /** Démarrer déjà connecté (tests). Défaut : `false`, pour exercer le parcours de connexion. */
  connected?: boolean;
  /** Latence simulée en ms. Défaut : 150. */
  latency?: number;
  /** Faire échouer la prochaine connexion (test du refus de consentement). */
  failConnect?: boolean;
  now?: Date;
}

const CALENDARS: CalendarInfo[] = [
  { id: 'principal', name: 'Mon agenda', color: '#6d5cf0', primary: true, writable: true },
  { id: 'equipe', name: 'Équipe produit', color: '#1f8f6b', primary: false, writable: true },
  { id: 'feries', name: 'Jours fériés', color: '#c7641a', primary: false, writable: false },
];

function seed(now: Date): CalendarEvent[] {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const at = (day: number, hour: number, hours: number, calendarId: string, title: string, location?: string): CalendarEvent => {
    const start = addHours(addDays(monday, day), hour);
    const event: CalendarEvent = {
      id: newId(),
      calendarId,
      title,
      start: start.toISOString(),
      end: addHours(start, hours).toISOString(),
      allDay: false,
    };
    if (location) event.location = location;
    return event;
  };
  const today = startOfDay(now);
  return [
    at(0, 9, 1, 'equipe', 'Point hebdomadaire', 'Salle Atlas'),
    at(0, 14, 2, 'principal', 'Rédaction du cahier des charges'),
    at(1, 10, 1.5, 'equipe', 'Revue de maquettes'),
    at(2, 12, 1, 'principal', 'Déjeuner avec Camille', 'Le Petit Zinc'),
    at(3, 15, 1, 'equipe', 'Démonstration client', 'Visio'),
    at(4, 9, 3, 'principal', 'Temps de concentration'),
    { id: newId(), calendarId: 'feries', title: 'Journée sans réunion', start: today.toISOString(), end: addDays(today, 1).toISOString(), allDay: true },
  ];
}

/**
 * Agenda factice en mémoire, pour le développement et les tests (jamais en production : voir
 * `calendar/index.ts`). Se comporte comme un vrai : statut, latence, agenda en lecture seule.
 */
export function createMockCalendar(options: MockCalendarOptions = {}): CalendarAdapter {
  const latency = options.latency ?? 150;
  let status: CalendarStatus = options.connected ? { state: 'connected', account: 'demo@exemple.fr' } : { state: 'disconnected' };
  let failConnect = options.failConnect ?? false;
  let events = seed(options.now ?? new Date());
  const listeners = new Set<(s: CalendarStatus) => void>();

  const delay = <T>(value: T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value), latency));
  const setStatus = (next: CalendarStatus): void => {
    status = next;
    for (const l of listeners) l(next);
  };
  const requireConnected = (): void => {
    if (status.state !== 'connected') throw new CalendarError('not_connected', 'Agenda non connecté.');
  };
  const requireWritable = (calendarId: string): void => {
    const calendar = CALENDARS.find((c) => c.id === calendarId);
    if (!calendar) throw new CalendarError('not_found', 'Agenda introuvable.');
    if (!calendar.writable) throw new CalendarError('denied', 'Cet agenda est en lecture seule.');
  };
  const withCard = (event: CalendarEvent): CalendarEvent => {
    const cardId = extractCardId(event.description);
    return cardId ? { ...event, cardId } : event;
  };

  return {
    kind: 'mock',
    status: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async connect() {
      setStatus({ state: 'connecting' });
      await delay(null);
      if (failConnect) {
        failConnect = false;
        setStatus({ state: 'error', message: 'Connexion refusée. Vous pouvez réessayer.' });
      } else {
        setStatus({ state: 'connected', account: 'demo@exemple.fr' });
      }
      return status;
    },
    disconnect() {
      setStatus({ state: 'disconnected' });
      return Promise.resolve();
    },
    async listCalendars() {
      requireConnected();
      return delay(CALENDARS.map((c) => ({ ...c })));
    },
    async listEvents(range) {
      requireConnected();
      const hits = events.filter(
        (e) => e.start < range.end && e.end > range.start && (!range.calendarIds || range.calendarIds.includes(e.calendarId)),
      );
      return delay(hits.map(withCard).sort((a, b) => a.start.localeCompare(b.start)));
    },
    async createEvent(input: CalendarEventInput) {
      requireConnected();
      requireWritable(input.calendarId);
      const event: CalendarEvent = withCard({ ...input, id: newId(), allDay: input.allDay ?? false, updatedAt: new Date().toISOString() });
      events = [...events, event];
      return delay(event);
    },
    async updateEvent(calendarId, eventId, patch) {
      requireConnected();
      requireWritable(calendarId);
      const current = events.find((e) => e.id === eventId && e.calendarId === calendarId);
      if (!current) throw new CalendarError('not_found', 'Événement introuvable.');
      if (patch.calendarId) requireWritable(patch.calendarId);
      const next = withCard({ ...current, ...patch, updatedAt: new Date().toISOString() });
      events = events.map((e) => (e === current ? next : e));
      return delay(next);
    },
    async deleteEvent(calendarId, eventId) {
      requireConnected();
      requireWritable(calendarId);
      if (!events.some((e) => e.id === eventId && e.calendarId === calendarId)) {
        throw new CalendarError('not_found', 'Événement introuvable.');
      }
      events = events.filter((e) => e.id !== eventId);
      await delay(null);
    },
  };
}
