import { describe, expect, it } from 'vitest';
import { allDayOn, layoutDay, nextFreeSlot, snap, visibleDays } from './plannerModel';
import type { CalendarEvent } from '@/platform';

const at = (d: string) => new Date(d);
const ev = (id: string, start: string, end: string, allDay = false): CalendarEvent => ({
  id,
  calendarId: 'c',
  title: id,
  start: at(start).toISOString(),
  end: at(end).toISOString(),
  allDay,
});
const DAY = at('2026-12-15T00:00:00');

describe('plannerModel', () => {
  it('visibleDays : semaine au lundi, 3 jours depuis le curseur', () => {
    expect(visibleDays('week', at('2026-12-17T10:00:00')).map((d) => d.getDate())).toEqual([14, 15, 16, 17, 18, 19, 20]);
    expect(visibleDays('3days', at('2026-12-17T10:00:00')).map((d) => d.getDate())).toEqual([17, 18, 19]);
    expect(visibleDays('day', DAY)).toHaveLength(1);
  });

  it('snap : quart d’heure, borné au jour', () => {
    expect(snap(67)).toBe(60);
    expect(snap(68)).toBe(75);
    expect(snap(-10)).toBe(0);
    expect(snap(2000)).toBe(1440);
  });

  it('layoutDay : colonnes pour les chevauchements, grappes indépendantes', () => {
    const placed = layoutDay(
      [
        ev('a', '2026-12-15T09:00:00', '2026-12-15T10:00:00'),
        ev('b', '2026-12-15T09:30:00', '2026-12-15T11:00:00'),
        ev('c', '2026-12-15T10:00:00', '2026-12-15T10:30:00'),
        ev('d', '2026-12-15T14:00:00', '2026-12-15T15:00:00'),
        ev('jour', '2026-12-15T00:00:00', '2026-12-16T00:00:00', true),
      ],
      DAY,
    );
    const by = Object.fromEntries(placed.map((p) => [p.event.id, p]));
    expect(Object.keys(by).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(by.a).toMatchObject({ top: 540, height: 60, column: 0, columns: 2 });
    expect(by.b).toMatchObject({ column: 1, columns: 2 });
    expect(by.c).toMatchObject({ column: 0, columns: 2 });
    expect(by.d).toMatchObject({ column: 0, columns: 1 });
  });

  it('layoutDay : événement débordant sur le jour suivant, borné', () => {
    const [p] = layoutDay([ev('nuit', '2026-12-15T23:00:00', '2026-12-16T02:00:00')], DAY);
    expect(p).toMatchObject({ top: 1380, height: 60 });
  });

  it('allDayOn : journées entières couvrant le jour', () => {
    const events = [ev('x', '2026-12-14T00:00:00', '2026-12-16T00:00:00', true), ev('y', '2026-12-16T00:00:00', '2026-12-17T00:00:00', true)];
    expect(allDayOn(events, DAY).map((e) => e.id)).toEqual(['x']);
  });

  it('nextFreeSlot : évite les créneaux occupés et les heures hors 8 h – 19 h', () => {
    const events = [ev('a', '2026-12-15T09:00:00', '2026-12-15T10:30:00')];
    expect(nextFreeSlot(events, at('2026-12-15T08:40:00')).start).toEqual(at('2026-12-15T10:30:00'));
    expect(nextFreeSlot([], at('2026-12-15T06:00:00')).start).toEqual(at('2026-12-15T08:00:00'));
    expect(nextFreeSlot([], at('2026-12-15T18:30:00')).start).toEqual(at('2026-12-16T08:00:00'));
  });
});
