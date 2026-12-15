import { addDays, startOfDay, startOfWeek } from 'date-fns';
import { WEEK_OPTIONS, parseDate } from '@/lib/dates';
import type { CalendarEvent } from '@/platform';
import type { PlannerRange } from '@/types';

/** Hauteur d'une heure dans la grille, en px (variable CSS `--hour-h` identique). */
export const HOUR_PX = 48;
/** Pas d'accroche de la grille, en minutes. */
export const SNAP_MIN = 15;
export const DAY_MIN = 24 * 60;

export const RANGE_DAYS: Record<PlannerRange, number> = { day: 1, '3days': 3, week: 7 };

/** Jours affichés : la semaine (lundi en tête) ou N jours à partir du curseur. */
export function visibleDays(range: PlannerRange, cursor: Date): Date[] {
  const first = range === 'week' ? startOfWeek(cursor, WEEK_OPTIONS) : startOfDay(cursor);
  return Array.from({ length: RANGE_DAYS[range] }, (_, i) => addDays(first, i));
}

/** Pas de navigation (précédent / suivant), en jours. */
export const stepDays = (range: PlannerRange): number => RANGE_DAYS[range];

export const snap = (minutes: number, step = SNAP_MIN): number => Math.max(0, Math.min(DAY_MIN, Math.round(minutes / step) * step));

/** Date d'un jour à une minute donnée (heure locale). */
export function atMinute(day: Date, minutes: number): Date {
  const d = startOfDay(day);
  d.setMinutes(minutes);
  return d;
}

export const minuteOfDay = (date: Date): number => date.getHours() * 60 + date.getMinutes();

export interface PlacedEvent {
  event: CalendarEvent;
  /** Minutes depuis minuit (bornées au jour). */
  top: number;
  height: number;
  column: number;
  columns: number;
}

/**
 * Disposition des événements horaires d'un jour : les événements qui se chevauchent se partagent
 * la largeur (colonnes), par grappes indépendantes. Les journées entières sont exclues.
 */
export function layoutDay(events: readonly CalendarEvent[], day: Date): PlacedEvent[] {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = addDays(startOfDay(day), 1).getTime();
  const items = events
    .filter((e) => !e.allDay)
    .map((event) => {
      const s = parseDate(event.start)?.getTime() ?? 0;
      const e = parseDate(event.end)?.getTime() ?? s;
      return { event, s: Math.max(s, dayStart), e: Math.min(Math.max(e, s + 15 * 60_000), dayEnd) };
    })
    .filter((i) => i.s < dayEnd && i.e > dayStart)
    .sort((a, b) => a.s - b.s || b.e - a.e);

  const placed: PlacedEvent[] = [];
  let cluster: { item: (typeof items)[number]; column: number }[] = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    const columns = Math.max(1, ...cluster.map((c) => c.column + 1));
    for (const { item, column } of cluster) {
      const top = (item.s - dayStart) / 60_000;
      placed.push({ event: item.event, top, height: Math.max(20, (item.e - item.s) / 60_000), column, columns });
    }
    cluster = [];
  };
  for (const item of items) {
    if (item.s >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    const taken = new Set(cluster.filter((c) => c.item.e > item.s).map((c) => c.column));
    let column = 0;
    while (taken.has(column)) column++;
    cluster.push({ item, column });
    clusterEnd = Math.max(clusterEnd, item.e);
  }
  flush();
  return placed;
}

/** Événements « journée entière » couvrant ce jour. */
export function allDayOn(events: readonly CalendarEvent[], day: Date): CalendarEvent[] {
  const start = startOfDay(day).toISOString();
  const end = addDays(startOfDay(day), 1).toISOString();
  return events.filter((e) => e.allDay && e.start < end && e.end > start);
}

/**
 * Prochain créneau libre d'une durée donnée, à partir de `from` (arrondi au quart d'heure
 * supérieur), entre 8 h et 19 h, sur 14 jours au plus. Repli : `from` arrondi.
 */
export function nextFreeSlot(events: readonly CalendarEvent[], from: Date, minutes = 60): { start: Date; end: Date } {
  const busy = events
    .filter((e) => !e.allDay)
    .map((e) => [parseDate(e.start)?.getTime() ?? 0, parseDate(e.end)?.getTime() ?? 0] as const);
  const roundUp = (d: Date) => new Date(Math.ceil(d.getTime() / (SNAP_MIN * 60_000)) * SNAP_MIN * 60_000);
  let cursor = roundUp(from);
  for (let i = 0; i < 14 * 24 * 4; i++) {
    const day = startOfDay(cursor);
    const open = atMinute(day, 8 * 60);
    const close = atMinute(day, 19 * 60);
    if (cursor < open) cursor = open;
    const end = new Date(cursor.getTime() + minutes * 60_000);
    if (end > close) {
      cursor = atMinute(addDays(day, 1), 8 * 60);
      continue;
    }
    const clash = busy.find(([s, e]) => s < end.getTime() && e > cursor.getTime());
    if (!clash) return { start: cursor, end };
    cursor = roundUp(new Date(clash[1]));
  }
  const start = roundUp(from);
  return { start, end: new Date(start.getTime() + minutes * 60_000) };
}
