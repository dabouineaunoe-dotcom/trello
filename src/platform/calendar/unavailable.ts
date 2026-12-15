import { CalendarError, type CalendarAdapter, type CalendarStatus } from './types';

/** Agenda absent : toutes les opérations échouent proprement, l'interface affiche l'état « non disponible ». */
export function createUnavailableCalendar(reason = 'L’agenda n’est pas disponible dans cette vue.'): CalendarAdapter {
  const status: CalendarStatus = { state: 'unavailable', reason };
  const fail = (): Promise<never> => Promise.reject(new CalendarError('unavailable', reason));
  return {
    kind: 'unavailable',
    status: () => status,
    subscribe: () => () => undefined,
    connect: () => Promise.resolve(status),
    disconnect: () => Promise.resolve(),
    listCalendars: fail,
    listEvents: fail,
    createEvent: fail,
    updateEvent: fail,
    deleteEvent: fail,
  };
}
