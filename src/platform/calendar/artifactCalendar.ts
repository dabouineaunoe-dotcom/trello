import {
  accessRoleOf,
  browserTimeZone,
  extractEvent,
  extractList,
  mergeEvents,
  nextPageToken,
  normalizeGoogleCalendars,
  normalizeGoogleEvent,
  toLocalDateTime,
} from './googleNormalize';
import { mapMcpError, RETRACT_CODES } from './mcpErrors';
import { asMcpError, type McpCallToolResult, type McpNamespace } from './mcpTypes';
import {
  CalendarError,
  type CalendarAdapter,
  type CalendarEvent,
  type CalendarEventInput,
  type CalendarEventPatch,
  type CalendarEventsUpdate,
  type CalendarInfo,
  type CalendarRange,
  type CalendarStatus,
} from './types';

/** Nom d'affichage du connecteur, tel que déclaré dans le manifeste `mcp` de l'artifact. */
export const CALENDAR_SERVER = 'Google Calendar';
/** Outils déclarés dans le manifeste : `{ mcp: { servers: [{ server, tools }] } }`. */
export const CALENDAR_TOOLS = ['list_calendars', 'list_events', 'get_event', 'create_event', 'update_event', 'delete_event'] as const;

export interface ArtifactCalendarOptions {
  /** Résolution de la capacité (défaut : `window.claude.use('mcp')`, paresseuse). */
  resolveMcp?: () => Promise<McpNamespace | null>;
  timeZone?: string;
  /** Attente avant l'unique nouvelle tentative d'une lecture (tests : 0). */
  retryDelay?: (hintMs?: number) => number;
  /** Intervalle d'actualisation des abonnements d'affichage. */
  refetchInterval?: number;
}

const MAX_PAGES = 4;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const defaultDelay = (hint?: number) => Math.min(hint ?? 0, 60_000) + 400 + Math.random() * 800;

/**
 * Agenda en artifact, sur le connecteur « Google Calendar » de l'utilisateur (capacité `mcp`).
 * Lecture pour l'affichage : `watchTool` (cache rejoué, actualisé) ; actions : `callTool` une
 * fois. Rien n'est résolu au démarrage : `connect()` (clic) résout la capacité et fait le premier
 * appel, qui déclenche le consentement.
 */
export function createArtifactCalendar(options: ArtifactCalendarOptions = {}): CalendarAdapter {
  const timeZone = options.timeZone ?? browserTimeZone();
  const retryDelay = options.retryDelay ?? defaultDelay;
  const refetchInterval = options.refetchInterval ?? 5 * 60_000;
  let status: CalendarStatus = { state: 'disconnected' };
  let calendars: CalendarInfo[] | null = null;
  let mcpPromise: Promise<McpNamespace | null> | null = null;
  const listeners = new Set<(s: CalendarStatus) => void>();

  const setStatus = (next: CalendarStatus): void => {
    status = next;
    for (const l of listeners) l(next);
  };
  const resolveMcp = (): Promise<McpNamespace | null> => {
    if (!mcpPromise) {
      const resolve = options.resolveMcp ?? (() => window.claude?.use('mcp') ?? Promise.resolve(null));
      mcpPromise = resolve().catch(() => null);
    }
    return mcpPromise;
  };
  const requireMcp = async (): Promise<McpNamespace> => {
    if (status.state !== 'connected') throw new CalendarError('not_connected', 'Agenda non connecté.');
    const mcp = await resolveMcp();
    if (!mcp) throw new CalendarError('unavailable', 'L’agenda n’est pas disponible dans cette vue.');
    return mcp;
  };
  const fail = (e: unknown, kind: { read?: boolean; write?: boolean }): CalendarError => {
    const mapped = mapMcpError(e, kind);
    if (mapped.status) {
      calendars = null;
      setStatus(mapped.status);
    }
    return mapped.error;
  };

  /** Lecture : une seule nouvelle tentative, seulement si l'erreur est marquée `retryable`. */
  async function read(mcp: McpNamespace, tool: string, input: Record<string, unknown>): Promise<McpCallToolResult> {
    try {
      return await mcp.callTool(CALENDAR_SERVER, tool, input);
    } catch (e) {
      const err = asMcpError(e);
      if (!err?.retryable) throw fail(e, { read: true });
      await wait(retryDelay(err.retryAfterMs));
      try {
        return await mcp.callTool(CALENDAR_SERVER, tool, input);
      } catch (again) {
        throw fail(again, { read: true });
      }
    }
  }
  async function write(mcp: McpNamespace, tool: string, input: Record<string, unknown>): Promise<unknown> {
    try {
      const result = await mcp.callTool(CALENDAR_SERVER, tool, input, { cache: false });
      try {
        // Les abonnements d'affichage se rechargent ; un ancien runtime peut refuser : sans effet.
        mcp.invalidate(CALENDAR_SERVER, 'list_events').catch(() => undefined);
      } catch {
        /* méthode absente */
      }
      return result.payload;
    } catch (e) {
      throw fail(e, { write: true });
    }
  }

  async function fetchCalendars(mcp: McpNamespace): Promise<CalendarInfo[]> {
    const items: unknown[] = [];
    let pageToken: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const result = await read(mcp, 'list_calendars', pageToken ? { pageSize: 250, pageToken } : { pageSize: 250 });
      items.push(...extractList(result.payload, ['calendars', 'items']));
      pageToken = nextPageToken(result.payload);
      if (!pageToken) break;
    }
    calendars = normalizeGoogleCalendars(items);
    return calendars;
  }

  const eventsInput = (calendarId: string, range: CalendarRange, pageToken?: string): Record<string, unknown> => ({
    calendarId,
    startTime: toLocalDateTime(range.start),
    endTime: toLocalDateTime(range.end),
    orderBy: 'startTime',
    pageSize: 250,
    ...(timeZone ? { timeZone } : {}),
    ...(pageToken ? { pageToken } : {}),
  });
  const absorb = (calendarId: string, payload: unknown): CalendarEvent[] => {
    const role = accessRoleOf(payload);
    const cal = calendars?.find((c) => c.id === calendarId);
    if (cal && role) cal.writable = role === 'owner' || role === 'writer';
    return extractList(payload, ['events', 'items'])
      .map((raw) => normalizeGoogleEvent(raw, calendarId))
      .filter((e): e is CalendarEvent => e !== null);
  };
  const toInput = (input: Partial<CalendarEventInput>): Record<string, unknown> => ({
    ...(input.title !== undefined ? { summary: input.title } : {}),
    ...(input.start ? { startTime: toLocalDateTime(input.start) } : {}),
    ...(input.end ? { endTime: toLocalDateTime(input.end) } : {}),
    ...(input.allDay !== undefined ? { allDay: input.allDay } : {}),
    ...(input.location !== undefined ? { location: input.location } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(timeZone ? { timeZone } : {}),
  });
  const parseWritten = (payload: unknown, calendarId: string): CalendarEvent => {
    const event = normalizeGoogleEvent(extractEvent(payload), calendarId);
    if (!event) throw new CalendarError('unknown', 'L’agenda a répondu sans l’événement : actualisez pour le voir.');
    return event;
  };

  const adapter: CalendarAdapter = {
    kind: 'artifact',
    status: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async connect() {
      setStatus({ state: 'connecting' });
      const mcp = await resolveMcp();
      if (!mcp) {
        setStatus({ state: 'unavailable', reason: 'L’agenda n’est pas disponible dans cette vue (connecteurs non autorisés ici).' });
        return status;
      }
      try {
        const list = await fetchCalendars(mcp);
        const primary = list.find((c) => c.primary);
        setStatus({ state: 'connected', ...(primary?.id.includes('@') ? { account: primary.id } : {}) });
      } catch (e) {
        if (status.state === 'connecting') {
          const message = e instanceof CalendarError ? e.message : 'Connexion à l’agenda impossible. Réessayez.';
          setStatus({ state: 'error', message });
        }
      }
      return status;
    },
    disconnect() {
      calendars = null;
      setStatus({ state: 'disconnected' });
      return Promise.resolve();
    },
    async listCalendars() {
      const mcp = await requireMcp();
      return (calendars ?? (await fetchCalendars(mcp))).map((c) => ({ ...c }));
    },
    async listEvents(range) {
      const mcp = await requireMcp();
      const ids = range.calendarIds ?? (calendars ?? (await fetchCalendars(mcp))).map((c) => c.id);
      const groups = await Promise.all(
        ids.map(async (calendarId) => {
          const events: CalendarEvent[] = [];
          let pageToken: string | undefined;
          for (let page = 0; page < MAX_PAGES; page++) {
            const result = await read(mcp, 'list_events', eventsInput(calendarId, range, pageToken));
            events.push(...absorb(calendarId, result.payload));
            pageToken = nextPageToken(result.payload);
            if (!pageToken) break;
          }
          return events;
        }),
      );
      return mergeEvents(groups, range);
    },
    async createEvent(input) {
      const mcp = await requireMcp();
      const payload = await write(mcp, 'create_event', { calendarId: input.calendarId, ...toInput(input) });
      return parseWritten(payload, input.calendarId);
    },
    async updateEvent(calendarId, eventId, patch: CalendarEventPatch) {
      const mcp = await requireMcp();
      if (patch.calendarId && patch.calendarId !== calendarId) {
        // Le connecteur ne déplace pas d'un agenda à l'autre : recréer puis supprimer l'original.
        const current = normalizeGoogleEvent(extractEvent((await read(mcp, 'get_event', { calendarId, eventId })).payload), calendarId);
        if (!current) throw new CalendarError('not_found', 'Événement introuvable.');
        const { id: _id, cardId: _card, htmlLink: _link, updatedAt: _u, ...base } = current;
        const created = await adapter.createEvent({ ...base, ...patch, calendarId: patch.calendarId });
        await write(mcp, 'delete_event', { calendarId, eventId });
        return created;
      }
      const { calendarId: _target, ...rest } = patch;
      const needsBounds = rest.allDay !== undefined && (!rest.start || !rest.end);
      if (needsBounds) throw new CalendarError('unknown', 'Indiquez le début et la fin pour changer le type de journée.');
      const payload = await write(mcp, 'update_event', { calendarId, eventId, ...toInput(rest) });
      return parseWritten(payload, calendarId);
    },
    async deleteEvent(calendarId, eventId) {
      const mcp = await requireMcp();
      await write(mcp, 'delete_event', { calendarId, eventId });
    },
    watchEvents(range, listener) {
      let closed = false;
      const stops: (() => void)[] = [];
      const byCalendar = new Map<string, { events: CalendarEvent[]; storedAt: number; revalidating: boolean }>();
      const emit = (error?: CalendarError) => {
        if (closed) return;
        const parts = [...byCalendar.values()];
        const update: CalendarEventsUpdate = {
          events: mergeEvents(parts.map((p) => p.events), range),
          storedAt: parts.length ? Math.min(...parts.map((p) => p.storedAt)) : Date.now(),
          revalidating: parts.some((p) => p.revalidating),
        };
        listener(error ? { ...update, error } : update);
      };
      void (async () => {
        try {
          const mcp = await requireMcp();
          const ids = range.calendarIds ?? (calendars ?? (await fetchCalendars(mcp))).map((c) => c.id);
          if (closed) return;
          if (ids.length === 0) emit();
          for (const calendarId of ids) {
            stops.push(
              mcp.watchTool(
                CALENDAR_SERVER,
                'list_events',
                eventsInput(calendarId, range),
                (event) => {
                  if (event.type === 'data') {
                    const { cache, payload } = event.result;
                    byCalendar.set(calendarId, { events: absorb(calendarId, payload), storedAt: cache?.storedAt ?? Date.now(), revalidating: cache?.revalidating ?? false });
                    emit();
                    return;
                  }
                  if (RETRACT_CODES.has(event.error.code)) byCalendar.delete(calendarId);
                  emit(fail(event.error, { read: true }));
                },
                { refetchInterval },
              ),
            );
          }
        } catch (e) {
          emit(e instanceof CalendarError ? e : fail(e, { read: true }));
        }
      })();
      return () => {
        closed = true;
        for (const stop of stops) stop();
      };
    },
  };
  return adapter;
}
