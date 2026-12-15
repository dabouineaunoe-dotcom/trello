import { addDays, format, startOfDay } from 'date-fns';
import { parseDate } from '@/lib/dates';
import type { CalendarEvent } from '@/platform';
import type { Card } from '@/types';

/** Clé de jour local `yyyy-MM-dd` (sert aussi d'id de zone de dépôt). */
export const dayKey = (date: Date): string => format(date, 'yyyy-MM-dd');

/** Jour local d'une clé `yyyy-MM-dd` (minuit local), `null` si invalide. */
export function parseDayKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Cartes datées regroupées par jour d'échéance (local), triées par heure puis titre. */
export function cardsByDay(cards: readonly Card[]): Map<string, Card[]> {
  const out = new Map<string, Card[]>();
  for (const card of cards) {
    const due = parseDate(card.due);
    if (!due) continue;
    const key = dayKey(due);
    const bucket = out.get(key);
    if (bucket) bucket.push(card);
    else out.set(key, [card]);
  }
  for (const bucket of out.values()) {
    bucket.sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '') || a.title.localeCompare(b.title, 'fr'));
  }
  return out;
}

/**
 * Événements d'agenda par jour local ; un événement sur plusieurs jours apparaît chaque jour
 * couvert (fin exclue). Journées entières d'abord, puis par heure.
 */
export function eventsByDay(events: readonly CalendarEvent[]): Map<string, CalendarEvent[]> {
  const out = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const start = parseDate(event.start);
    const end = parseDate(event.end);
    if (!start || !end) continue;
    let day = startOfDay(start);
    for (let i = 0; i < 62 && day < end; i++) {
      const key = dayKey(day);
      const bucket = out.get(key);
      if (bucket) bucket.push(event);
      else out.set(key, [event]);
      day = addDays(day, 1);
    }
  }
  for (const bucket of out.values()) {
    bucket.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start));
  }
  return out;
}

/** Nouvelle échéance après dépôt sur un jour : l'heure est gardée, 18:00 pour une carte sans heure. */
export function dueOnDay(current: string | undefined, day: Date): string {
  const previous = parseDate(current);
  const hours = previous ? previous.getHours() : 18;
  const minutes = previous ? previous.getMinutes() : 0;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes).toISOString();
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Nom accessible du résumé d'un jour (mois < 640 px) : « 2 cartes », « 1 carte et 1 événement ». */
export function daySummaryLabel(cardCount: number, eventCount: number): string {
  const cards = plural(cardCount, 'carte', 'cartes');
  if (eventCount === 0) return cards;
  const events = plural(eventCount, 'événement', 'événements');
  return cardCount === 0 ? events : `${cards} et ${events}`;
}
