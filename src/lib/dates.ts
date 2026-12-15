import {
  addDays,
  differenceInCalendarDays,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  formatDistanceToNow,
  isSameDay,
  isSameYear,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { fr } from 'date-fns/locale';
import type { DueFilter, ISO } from '@/types';

/** Locale unique de l'application. La semaine commence le lundi. */
export const LOCALE = fr;
export const WEEK_OPTIONS = { locale: fr, weekStartsOn: 1 } as const;

/** Délai en dessous duquel une échéance est « bientôt » (24 h). */
export const DUE_SOON_MS = 24 * 60 * 60 * 1000;

export type DueStatus = 'none' | 'complete' | 'overdue' | 'soon' | 'later';

export function nowISO(): ISO {
  return new Date().toISOString();
}

export function toISO(date: Date): ISO {
  return date.toISOString();
}

/** Analyse tolérante : renvoie `null` pour une valeur absente ou invalide (donnée non fiable). */
export function parseDate(value: ISO | null | undefined): Date | null {
  if (!value) return null;
  const d = parseISO(value);
  return isValid(d) ? d : null;
}

/** Statut d'échéance d'une carte ou d'un item, pour la couleur du badge. */
export function dueStatus(
  item: { due?: ISO; dueComplete?: boolean; done?: boolean },
  now: Date = new Date(),
): DueStatus {
  const due = parseDate(item.due);
  if (!due) return 'none';
  if (item.dueComplete || item.done) return 'complete';
  const delta = due.getTime() - now.getTime();
  if (delta < 0) return 'overdue';
  if (delta <= DUE_SOON_MS) return 'soon';
  return 'later';
}

export const DUE_STATUS_LABEL: Record<DueStatus, string> = {
  none: 'Sans échéance',
  complete: 'Terminée',
  overdue: 'En retard',
  soon: 'Bientôt',
  later: 'À venir',
};

function hasTime(date: Date): boolean {
  return date.getHours() !== 0 || date.getMinutes() !== 0;
}

/** « 15 déc. », « 15 déc. 2027 » si autre année. */
export function formatDay(value: ISO | Date, now: Date = new Date()): string {
  const d = typeof value === 'string' ? parseDate(value) : value;
  if (!d) return '';
  return format(d, isSameYear(d, now) ? 'd MMM' : 'd MMM yyyy', { locale: fr });
}

/** « 15 déc. à 14:30 » ; l'heure est omise à minuit pile. */
export function formatDue(value: ISO | Date, now: Date = new Date()): string {
  const d = typeof value === 'string' ? parseDate(value) : value;
  if (!d) return '';
  const day = formatDay(d, now);
  return hasTime(d) ? `${day} à ${format(d, 'HH:mm')}` : day;
}

/** « mardi 15 décembre 2026 à 14:30 » (infobulles, lecteurs d'écran). */
export function formatFull(value: ISO | Date): string {
  const d = typeof value === 'string' ? parseDate(value) : value;
  if (!d) return '';
  return format(d, "EEEE d MMMM yyyy 'à' HH:mm", { locale: fr });
}

/** « 15 déc. – 20 déc. » pour une plage début/échéance ; gère l'absence de l'une des deux. */
export function formatRange(start: ISO | undefined, due: ISO | undefined, now: Date = new Date()): string {
  const s = parseDate(start);
  const e = parseDate(due);
  if (s && e) return `${formatDay(s, now)} – ${formatDue(e, now)}`;
  if (e) return formatDue(e, now);
  if (s) return `Début : ${formatDay(s, now)}`;
  return '';
}

/** « il y a 3 minutes », « dans 2 jours ». */
export function formatRelative(value: ISO | Date): string {
  const d = typeof value === 'string' ? parseDate(value) : value;
  if (!d) return '';
  return formatDistanceToNow(d, { locale: fr, addSuffix: true });
}

export function formatTime(value: ISO | Date): string {
  const d = typeof value === 'string' ? parseDate(value) : value;
  return d ? format(d, 'HH:mm') : '';
}

/** Valeur pour `<input type="date">` (date locale). */
export function toDateInputValue(value: ISO | Date | null | undefined): string {
  const d = typeof value === 'string' ? parseDate(value) : (value ?? null);
  return d ? format(d, 'yyyy-MM-dd') : '';
}

/** Valeur pour `<input type="time">` (heure locale). */
export function toTimeInputValue(value: ISO | Date | null | undefined): string {
  const d = typeof value === 'string' ? parseDate(value) : (value ?? null);
  return d ? format(d, 'HH:mm') : '';
}

/** Combine un jour local et une heure `HH:mm` en ISO UTC. Heure invalide = minuit. */
export function combineDateTime(day: Date, time: string): ISO {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  const h = match ? Math.min(23, Number(match[1])) : 0;
  const m = match ? Math.min(59, Number(match[2])) : 0;
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
  return d.toISOString();
}

/** Déplace une échéance sur un autre jour en conservant l'heure (vue Calendrier). */
export function moveToDay(value: ISO, day: Date): ISO {
  const d = parseDate(value) ?? day;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), d.getHours(), d.getMinutes()).toISOString();
}

/** Vrai si l'échéance satisfait le critère de filtre (SPEC §5.2 Filtres). */
export function matchesDueFilter(
  item: { due?: ISO; dueComplete?: boolean },
  filter: DueFilter,
  now: Date = new Date(),
): boolean {
  const due = parseDate(item.due);
  switch (filter) {
    case 'none':
      return due === null;
    case 'overdue':
      return due !== null && !item.dueComplete && due.getTime() < now.getTime();
    case 'today':
      return due !== null && isSameDay(due, now);
    case 'week':
      return due !== null && due >= startOfWeek(now, WEEK_OPTIONS) && due <= endOfWeek(now, WEEK_OPTIONS);
    case 'month':
      return due !== null && due >= startOfMonth(now) && due <= endOfMonth(now);
  }
}

export const DUE_FILTER_LABEL: Record<DueFilter, string> = {
  none: 'Sans date',
  overdue: 'En retard',
  today: 'Aujourd’hui',
  week: 'Cette semaine',
  month: 'Ce mois-ci',
};

/** Les 42 jours (6 semaines, lundi en tête) de la grille du mois contenant `month`. */
export function monthGrid(month: Date): Date[] {
  const first = startOfWeek(startOfMonth(month), WEEK_OPTIONS);
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

/** Les 7 jours de la semaine contenant `day`, lundi en tête. */
export function weekDays(day: Date): Date[] {
  const first = startOfWeek(day, WEEK_OPTIONS);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/** Initiales des jours, lundi en tête : `['lun.', 'mar.', …]`. */
export function weekdayLabels(pattern: 'EEEEEE' | 'EEE' | 'EEEE' = 'EEE'): string[] {
  return weekDays(new Date()).map((d) => format(d, pattern, { locale: fr }));
}

export function formatMonthTitle(month: Date): string {
  const s = format(month, 'LLLL yyyy', { locale: fr });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export { addDays, differenceInCalendarDays, endOfDay, isSameDay, startOfDay };
