import { format } from 'date-fns';
import { extractCardId, type CalendarEvent, type CalendarInfo } from './types';

/**
 * Normalisation défensive des réponses Google Agenda (connecteur `mcp` et API REST v3 ont des
 * formes voisines, qui peuvent varier) : tout ce qui arrive est une donnée non fiable.
 */

type Obj = Record<string, unknown>;

export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v : undefined);

/** Couleurs de repli quand le serveur n'en fournit pas (le connecteur n'en renvoie aucune). */
export const FALLBACK_COLORS = ['#6d5cf0', '#1f8f6b', '#c7641a', '#d0457a', '#2b7fd4', '#8a5a00', '#7a4bd1', '#0f8a8a'];

const HEX = /^#[0-9a-f]{6}$/i;
/** Agendas publics de Google (jours fériés, anniversaires…) : toujours en lecture seule. */
const READONLY_ID = /(#|@group\.v\.calendar\.google\.com$|@import\.calendar\.google\.com$)/i;

/** Date-heure locale sans décalage (`2026-04-30T10:00:00`), forme attendue par le connecteur. */
export function toLocalDateTime(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm:ss");
}

/** Fuseau IANA du navigateur, pour interpréter sans ambiguïté les heures locales envoyées. */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** Texte brut d'une description qui peut contenir du HTML (jamais injecté tel quel). */
export function descriptionToText(value: unknown): string | undefined {
  const raw = str(value);
  if (!raw) return undefined;
  if (!/<[a-z!/][^>]*>/i.test(raw)) return raw;
  const withBreaks = raw.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n');
  const text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? '';
  return text.replace(/\n{3,}/g, '\n\n').trim() || undefined;
}

function parseWhen(value: unknown): { iso: string; allDay: boolean } | null {
  const node = isObj(value) ? value : { dateTime: value };
  const dateTime = str(node.dateTime);
  if (dateTime) {
    const d = new Date(dateTime);
    return Number.isNaN(d.getTime()) ? null : { iso: d.toISOString(), allDay: false };
  }
  const date = str(node.date);
  const m = date ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  if (!m) return null;
  return { iso: new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toISOString(), allDay: true };
}

/** Un événement Google → `CalendarEvent`, ou `null` s'il est inexploitable ou annulé. */
export function normalizeGoogleEvent(raw: unknown, calendarId: string): CalendarEvent | null {
  if (!isObj(raw)) return null;
  const id = str(raw.id);
  if (!id || raw.status === 'cancelled') return null;
  const start = parseWhen(raw.start ?? raw.startTime);
  if (!start) return null;
  const end = parseWhen(raw.end ?? raw.endTime);
  const fallbackEnd = new Date(new Date(start.iso).getTime() + (start.allDay ? 86_400_000 : 3_600_000)).toISOString();
  const endIso = end && end.iso > start.iso ? end.iso : fallbackEnd;
  const event: CalendarEvent = {
    id,
    calendarId: str(raw.calendarId) ?? calendarId,
    title: (str(raw.summary) ?? str(raw.title) ?? '').trim() || 'Sans titre',
    start: start.iso,
    end: endIso,
    allDay: start.allDay,
  };
  const location = str(raw.location);
  if (location) event.location = location;
  const description = descriptionToText(raw.description);
  if (description) event.description = description;
  const link = str(raw.htmlLink);
  if (link?.startsWith('https://')) event.htmlLink = link;
  const cardId = extractCardId(description);
  if (cardId) event.cardId = cardId;
  const updated = str(raw.updated);
  if (updated && !Number.isNaN(Date.parse(updated))) event.updatedAt = new Date(updated).toISOString();
  return event;
}

/** Trouve le tableau d'éléments d'une réponse (`events`, `items`, `calendars`… ou un tableau nu). */
export function extractList(payload: unknown, keys: readonly string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!isObj(payload)) return [];
  for (const key of keys) {
    const value = payload[key];
    if (Array.isArray(value)) return value;
  }
  return [];
}

export function nextPageToken(payload: unknown): string | undefined {
  return isObj(payload) ? str(payload.nextPageToken) : undefined;
}

/** Liste d'agendas Google → `CalendarInfo[]` (couleur, agenda principal et droits déduits au mieux). */
export function normalizeGoogleCalendars(items: unknown[]): CalendarInfo[] {
  const out: CalendarInfo[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    if (!isObj(raw)) continue;
    const id = str(raw.id);
    if (!id || seen.has(id) || raw.deleted === true || raw.hidden === true) continue;
    seen.add(id);
    const role = str(raw.accessRole);
    const color = str(raw.backgroundColor);
    out.push({
      id,
      name: (str(raw.summaryOverride) ?? str(raw.summary) ?? id).trim(),
      color: color && HEX.test(color) ? color : (FALLBACK_COLORS[out.length % FALLBACK_COLORS.length] ?? '#6d5cf0'),
      primary: raw.primary === true,
      writable: role ? role === 'owner' || role === 'writer' : !READONLY_ID.test(id),
    });
  }
  if (out.length > 0 && !out.some((c) => c.primary)) {
    const guess = out.find((c) => c.writable && !READONLY_ID.test(c.id)) ?? out[0];
    if (guess) guess.primary = true;
  }
  return out.sort((a, b) => Number(b.primary) - Number(a.primary));
}

/** Rôle d'accès renvoyé avec une liste d'événements (`reader` → agenda en lecture seule). */
export function accessRoleOf(payload: unknown): string | undefined {
  return isObj(payload) ? str(payload.accessRole) : undefined;
}

/** Événement dans une réponse de création/modification (`{ event }` ou l'événement nu). */
export function extractEvent(payload: unknown): unknown {
  if (isObj(payload) && isObj(payload.event)) return payload.event;
  return payload;
}

/** Fusionne, filtre sur la plage et trie des événements de plusieurs agendas. */
export function mergeEvents(groups: Iterable<CalendarEvent[]>, range: { start: string; end: string }): CalendarEvent[] {
  const all: CalendarEvent[] = [];
  for (const group of groups) for (const e of group) if (e.start < range.end && e.end > range.start) all.push(e);
  return all.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title, 'fr'));
}
