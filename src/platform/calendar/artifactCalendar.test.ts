import { describe, expect, it, vi } from 'vitest';
import { CALENDAR_SERVER, createArtifactCalendar } from './artifactCalendar';
import type { McpCallToolResult, McpNamespace, McpWatchEvent } from './mcpTypes';
import { CalendarError } from './types';

type Handler = (input: Record<string, unknown>) => unknown;

/** Rejet au format `McpError` (une `Error` portant `code`). */
const mcpError = (code: string, extra: { retryable?: boolean; message?: string } = {}) =>
  Object.assign(new Error(extra.message ?? ''), { code, ...extra });

/** Faux espace `mcp` : chaque outil est une fonction ; une erreur levée = rejet `McpError`. */
function fakeMcp(tools: Record<string, Handler>) {
  const calls: { tool: string; input: Record<string, unknown>; options?: unknown }[] = [];
  const watches: { tool: string; input: Record<string, unknown>; handler: (e: McpWatchEvent) => void; stopped: boolean }[] = [];
  const mcp: McpNamespace = {
    callTool: vi.fn((server: string, tool: string, input?: unknown, options?: unknown) => {
      expect(server).toBe(CALENDAR_SERVER);
      const args = (input ?? {}) as Record<string, unknown>;
      calls.push({ tool, input: args, options });
      const fn = tools[tool];
      if (!fn) return Promise.reject(mcpError('not_in_manifest'));
      try {
        const payload = fn(args);
        return Promise.resolve({ content: [], payload } as McpCallToolResult);
      } catch (e) {
        return Promise.reject(e as Error);
      }
    }),
    watchTool: vi.fn((_server: string, tool: string, input: unknown, handler: (e: McpWatchEvent) => void) => {
      const watch = { tool, input: input as Record<string, unknown>, handler, stopped: false };
      watches.push(watch);
      return () => {
        watch.stopped = true;
      };
    }),
    invalidate: vi.fn(() => Promise.resolve()),
  };
  return { mcp, calls, watches };
}

const CALENDARS = {
  calendars: [
    { id: 'moi@exemple.fr', summary: 'moi@exemple.fr', timeZone: 'Europe/Paris' },
    { id: 'fr.french#holiday@group.v.calendar.google.com', summary: 'Jours fériés en France' },
  ],
};

const EVENTS = {
  accessRole: 'owner',
  events: [
    { id: 'e1', summary: 'Point équipe', start: { dateTime: '2026-12-14T09:00:00+01:00' }, end: { dateTime: '2026-12-14T09:30:00+01:00' }, htmlLink: 'https://www.google.com/calendar/event?eid=x', status: 'confirmed' },
    { id: 'e2', summary: 'Congés', start: { date: '2026-12-15' }, end: { date: '2026-12-16' } },
    { id: 'e3', summary: 'Annulé', status: 'cancelled', start: { dateTime: '2026-12-14T10:00:00Z' }, end: { dateTime: '2026-12-14T11:00:00Z' } },
    { id: 'e4', summary: '<b>Travail</b>', description: 'Avant<br>Flowboard : #c-abcdefghijkl', start: { dateTime: '2026-12-16T13:00:00Z' }, end: { dateTime: '2026-12-16T14:00:00Z' }, htmlLink: 'javascript:alert(1)' },
    'déchet',
  ],
};

const RANGE = { start: '2026-12-13T23:00:00.000Z', end: '2026-12-20T23:00:00.000Z' };

async function connected(tools: Record<string, Handler> = {}) {
  const fake = fakeMcp({ list_calendars: () => CALENDARS, list_events: () => EVENTS, ...tools });
  const cal = createArtifactCalendar({ resolveMcp: () => Promise.resolve(fake.mcp), timeZone: 'Europe/Paris', retryDelay: () => 0 });
  await cal.connect();
  return { cal, ...fake };
}

describe('createArtifactCalendar', () => {
  it('ne résout rien avant connect() et reste « non connecté »', () => {
    const resolveMcp = vi.fn(() => Promise.resolve(null));
    const cal = createArtifactCalendar({ resolveMcp });
    expect(cal.status()).toEqual({ state: 'disconnected' });
    expect(resolveMcp).not.toHaveBeenCalled();
  });

  it('capacité absente (null) : statut « indisponible »', async () => {
    const cal = createArtifactCalendar({ resolveMcp: () => Promise.resolve(null) });
    const status = await cal.connect();
    expect(status.state).toBe('unavailable');
  });

  it('connexion : premier appel list_calendars, compte et agendas normalisés', async () => {
    const { cal } = await connected();
    expect(cal.status()).toEqual({ state: 'connected', account: 'moi@exemple.fr' });
    const calendars = await cal.listCalendars();
    expect(calendars).toHaveLength(2);
    expect(calendars[0]).toMatchObject({ id: 'moi@exemple.fr', primary: true, writable: true });
    expect(calendars[1]).toMatchObject({ primary: false, writable: false });
    expect(calendars[0]?.color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('refus de consentement : statut erreur, nouvelle tentative possible', async () => {
    let refuse = true;
    const fake = fakeMcp({
      list_calendars: () => {
        if (refuse) throw mcpError('not_in_manifest', { message: 'declined' });
        return CALENDARS;
      },
    });
    const cal = createArtifactCalendar({ resolveMcp: () => Promise.resolve(fake.mcp) });
    expect((await cal.connect()).state).toBe('error');
    refuse = false;
    expect((await cal.connect()).state).toBe('connected');
  });

  it('needs_reauth : message pour reconnecter le connecteur', async () => {
    const fake = fakeMcp({ list_calendars: () => { throw mcpError('needs_reauth', { message: 'x' }); } });
    const cal = createArtifactCalendar({ resolveMcp: () => Promise.resolve(fake.mcp) });
    const status = await cal.connect();
    expect(status.state === 'error' && status.message).toMatch(/Connecteurs/);
  });

  it('listEvents : heures locales sans décalage, fuseau, normalisation défensive', async () => {
    const { cal, calls } = await connected();
    const events = await cal.listEvents({ ...RANGE, calendarIds: ['moi@exemple.fr'] });
    const call = calls.find((c) => c.tool === 'list_events');
    expect(call?.input).toMatchObject({ calendarId: 'moi@exemple.fr', timeZone: 'Europe/Paris' });
    expect(call?.input.startTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    expect(events.map((e) => e.id)).toEqual(['e1', 'e2', 'e4']);
    expect(events[0]).toMatchObject({ title: 'Point équipe', allDay: false, start: '2026-12-14T08:00:00.000Z' });
    expect(events[1]?.allDay).toBe(true);
    const work = events[2];
    expect(work?.cardId).toBe('abcdefghijkl');
    expect(work?.htmlLink).toBeUndefined();
    expect(work?.description).toBe('Avant\nFlowboard : #c-abcdefghijkl');
  });

  it('lecture : une seule nouvelle tentative si retryable', async () => {
    let n = 0;
    const { cal } = await connected({
      list_events: () => {
        n += 1;
        throw mcpError('server_unavailable', { retryable: true });
      },
    });
    await expect(cal.listEvents({ ...RANGE, calendarIds: ['moi@exemple.fr'] })).rejects.toMatchObject({ code: 'network' });
    expect(n).toBe(2);
  });

  it('écriture : jamais retentée, échec ambigu signalé, cache désactivé et invalidé', async () => {
    let n = 0;
    const { cal, mcp } = await connected({
      create_event: () => {
        n += 1;
        throw mcpError('server_unavailable', { retryable: true });
      },
    });
    const input = { calendarId: 'moi@exemple.fr', title: 'Bloc', start: RANGE.start, end: RANGE.end };
    await expect(cal.createEvent(input)).rejects.toThrow(/peut-être abouti/);
    expect(n).toBe(1);
    expect(mcp.invalidate).not.toHaveBeenCalled();
  });

  it('createEvent / updateEvent / deleteEvent : arguments du connecteur', async () => {
    const created = { id: 'n1', summary: 'Bloc', start: { dateTime: '2026-12-14T10:00:00+01:00' }, end: { dateTime: '2026-12-14T11:00:00+01:00' } };
    const { cal, calls, mcp } = await connected({
      create_event: () => ({ event: created }),
      update_event: (i) => ({ ...created, summary: i.summary }),
      delete_event: () => ({}),
    });
    const event = await cal.createEvent({ calendarId: 'moi@exemple.fr', title: 'Bloc', start: '2026-12-14T09:00:00.000Z', end: '2026-12-14T10:00:00.000Z', description: 'Flowboard : #c-abcdefghijkl' });
    expect(event.id).toBe('n1');
    const create = calls.find((c) => c.tool === 'create_event');
    expect(create?.input).toMatchObject({ calendarId: 'moi@exemple.fr', summary: 'Bloc', description: 'Flowboard : #c-abcdefghijkl' });
    expect(create?.options).toEqual({ cache: false });
    expect(mcp.invalidate).toHaveBeenCalledWith(CALENDAR_SERVER, 'list_events');
    const updated = await cal.updateEvent('moi@exemple.fr', 'n1', { title: 'Renommé' });
    expect(updated.title).toBe('Renommé');
    expect(calls.find((c) => c.tool === 'update_event')?.input).toMatchObject({ eventId: 'n1', calendarId: 'moi@exemple.fr', summary: 'Renommé' });
    await cal.deleteEvent('moi@exemple.fr', 'n1');
    expect(calls.find((c) => c.tool === 'delete_event')?.input).toEqual({ calendarId: 'moi@exemple.fr', eventId: 'n1' });
  });

  it('tool_error : message du connecteur affiché comme texte', async () => {
    const { cal } = await connected({ delete_event: () => { throw mcpError('tool_error', { message: 'Event not found' }); } });
    const error = await cal.deleteEvent('moi@exemple.fr', 'zz').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CalendarError);
    expect((error as CalendarError).message).toContain('Event not found');
  });

  it('watchEvents : watchTool pour l’affichage, fraîcheur depuis cache.storedAt, retrait sur refus', async () => {
    const { cal, watches } = await connected();
    const updates: { ids: string[]; storedAt: number; error?: string }[] = [];
    const stop = cal.watchEvents!({ ...RANGE, calendarIds: ['moi@exemple.fr'] }, (u) => updates.push({ ids: u.events.map((e) => e.id), storedAt: u.storedAt, ...(u.error ? { error: u.error.code } : {}) }));
    await vi.waitFor(() => expect(watches).toHaveLength(1));
    const watch = watches[0]!;
    expect(watch.tool).toBe('list_events');
    watch.handler({ type: 'data', result: { content: [], payload: EVENTS, cache: { storedAt: 1234, revalidating: true } } });
    expect(updates.at(-1)).toEqual({ ids: ['e1', 'e2', 'e4'], storedAt: 1234 });
    watch.handler({ type: 'error', error: { code: 'server_unavailable', message: '', retryable: true } });
    expect(updates.at(-1)).toMatchObject({ ids: ['e1', 'e2', 'e4'], error: 'network' });
    watch.handler({ type: 'error', error: { code: 'needs_reauth', message: '' } });
    expect(updates.at(-1)).toMatchObject({ ids: [], error: 'not_connected' });
    expect(cal.status().state).toBe('error');
    stop();
    expect(watch.stopped).toBe(true);
  });
});
