import { describe, expect, it, vi } from 'vitest';
import type { GoogleOAuth2, TokenResponse } from './googleApi';
import { createStandaloneCalendar } from './standaloneCalendar';

function fakeGis(response: TokenResponse = { access_token: 'jeton', expires_in: 3600 }): GoogleOAuth2 {
  return {
    initTokenClient: ({ callback }) => ({ requestAccessToken: () => callback(response) }),
    revoke: vi.fn(),
  };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function fakeFetch(routes: (method: string, url: URL, body: unknown) => Response | undefined) {
  const calls: { method: string; url: URL; body: unknown; auth: string | null }[] = [];
  const fn = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const method = init?.method ?? 'GET';
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body, auth: new Headers(init?.headers).get('Authorization') });
    if (url.pathname.endsWith('/userinfo')) return Promise.resolve(json({ name: 'Ada', email: 'ada@exemple.fr', picture: 'https://lh3.example/p.png' }));
    return Promise.resolve(routes(method, url, body) ?? json({}, 404));
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

describe('createStandaloneCalendar', () => {
  it('sans identifiant client : « non configuré », sans réseau', async () => {
    const { fetch, calls } = fakeFetch(() => undefined);
    const cal = createStandaloneCalendar({ clientId: '', fetch });
    expect(cal.status()).toMatchObject({ state: 'unavailable' });
    expect((cal.status() as { reason: string }).reason).toMatch(/VITE_GOOGLE_CLIENT_ID/);
    await cal.connect();
    expect(calls).toHaveLength(0);
  });

  it('ne charge GIS que dans connect(), puis profil et compte', async () => {
    const loadGis = vi.fn(() => Promise.resolve(fakeGis()));
    const onProfile = vi.fn();
    const { fetch } = fakeFetch(() => undefined);
    const cal = createStandaloneCalendar({ clientId: 'id.apps.googleusercontent.com', fetch, loadGis, onProfile });
    expect(loadGis).not.toHaveBeenCalled();
    expect(cal.status()).toEqual({ state: 'disconnected' });
    const status = await cal.connect();
    expect(loadGis).toHaveBeenCalledOnce();
    expect(status).toEqual({ state: 'connected', account: 'ada@exemple.fr' });
    expect(onProfile).toHaveBeenCalledWith({ name: 'Ada', email: 'ada@exemple.fr', picture: 'https://lh3.example/p.png' });
  });

  it('consentement refusé : statut erreur', async () => {
    const { fetch } = fakeFetch(() => undefined);
    const cal = createStandaloneCalendar({ clientId: 'x', fetch, loadGis: () => Promise.resolve(fakeGis({ error: 'access_denied' })) });
    const status = await cal.connect();
    expect(status.state).toBe('error');
  });

  it('agendas et événements via REST v3, jeton porté', async () => {
    const { fetch, calls } = fakeFetch((method, url) => {
      if (url.pathname.endsWith('/calendarList')) {
        return json({ items: [{ id: 'ada@exemple.fr', summary: 'Ada', primary: true, accessRole: 'owner', backgroundColor: '#9fe1e7' }, { id: 'x', summary: 'Partagé', accessRole: 'reader' }] });
      }
      if (method === 'GET' && url.pathname.includes('/events')) {
        return json({ items: [{ id: 'e1', summary: 'Revue', start: { dateTime: '2026-12-14T09:00:00Z' }, end: { dateTime: '2026-12-14T10:00:00Z' } }] });
      }
      return undefined;
    });
    const cal = createStandaloneCalendar({ clientId: 'x', fetch, loadGis: () => Promise.resolve(fakeGis()) });
    await cal.connect();
    const calendars = await cal.listCalendars();
    expect(calendars.map((c) => [c.id, c.writable, c.color])).toEqual([
      ['ada@exemple.fr', true, '#9fe1e7'],
      ['x', false, expect.stringMatching(/^#/) as unknown],
    ]);
    const events = await cal.listEvents({ start: '2026-12-14T00:00:00.000Z', end: '2026-12-21T00:00:00.000Z', calendarIds: ['ada@exemple.fr'] });
    expect(events.map((e) => e.title)).toEqual(['Revue']);
    const list = calls.find((c) => c.url.pathname.endsWith('/events'));
    expect(list?.url.searchParams.get('singleEvents')).toBe('true');
    expect(list?.auth).toBe('Bearer jeton');
  });

  it('création, déplacement d’agenda, suppression', async () => {
    const event = { id: 'n1', summary: 'Bloc', start: { dateTime: '2026-12-14T09:00:00Z' }, end: { dateTime: '2026-12-14T10:00:00Z' } };
    const { fetch, calls } = fakeFetch((method) => {
      if (method === 'POST' || method === 'PATCH') return json(event);
      if (method === 'DELETE') return new Response(null, { status: 204 });
      return undefined;
    });
    const cal = createStandaloneCalendar({ clientId: 'x', fetch, loadGis: () => Promise.resolve(fakeGis()) });
    await cal.connect();
    await cal.createEvent({ calendarId: 'a', title: 'Bloc', start: '2026-12-14T09:00:00.000Z', end: '2026-12-14T10:00:00.000Z' });
    expect(calls.at(-1)?.body).toMatchObject({ summary: 'Bloc', start: { dateTime: '2026-12-14T09:00:00.000Z' } });
    const moved = await cal.updateEvent('a', 'n1', { calendarId: 'b', title: 'Bloc 2' });
    expect(moved.calendarId).toBe('b');
    expect(calls.some((c) => c.url.pathname.endsWith('/calendars/a/events/n1/move') && c.url.searchParams.get('destination') === 'b')).toBe(true);
    expect(calls.at(-1)?.url.pathname).toBe('/calendar/v3/calendars/b/events/n1');
    await cal.deleteEvent('b', 'n1');
    expect(calls.at(-1)?.method).toBe('DELETE');
  });

  it('401 : session expirée, statut erreur', async () => {
    const { fetch } = fakeFetch(() => json({}, 401));
    const cal = createStandaloneCalendar({ clientId: 'x', fetch, loadGis: () => Promise.resolve(fakeGis()) });
    await cal.connect();
    await expect(cal.listEvents({ start: 'a', end: 'b', calendarIds: ['p'] })).rejects.toMatchObject({ code: 'not_connected' });
    expect(cal.status().state).toBe('error');
  });

  it('5xx : une seule nouvelle tentative pour une lecture', async () => {
    let n = 0;
    const { fetch } = fakeFetch(() => {
      n += 1;
      return json({}, 503);
    });
    const cal = createStandaloneCalendar({ clientId: 'x', fetch, loadGis: () => Promise.resolve(fakeGis()), retryDelay: () => 0 });
    await cal.connect();
    await expect(cal.listEvents({ start: 'a', end: 'b', calendarIds: ['p'] })).rejects.toMatchObject({ code: 'network' });
    expect(n).toBe(2);
  });
});
