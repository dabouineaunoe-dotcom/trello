import { describe, expect, it } from 'vitest';
import { combineDateTime, dueStatus, formatDue, matchesDueFilter, monthGrid, moveToDay, parseDate, weekDays } from './dates';

const now = new Date(2026, 11, 15, 12, 0); // mardi 15 décembre 2026, 12:00 (heure locale)
const at = (d: Date): string => d.toISOString();

describe('dates', () => {
  it('analyse prudemment', () => {
    expect(parseDate(undefined)).toBeNull();
    expect(parseDate('pas une date')).toBeNull();
    expect(parseDate('2026-12-15T10:00:00.000Z')).toBeInstanceOf(Date);
  });

  it('calcule le statut d’échéance', () => {
    expect(dueStatus({}, now)).toBe('none');
    expect(dueStatus({ due: at(new Date(2026, 11, 14)) }, now)).toBe('overdue');
    expect(dueStatus({ due: at(new Date(2026, 11, 15, 20)) }, now)).toBe('soon');
    expect(dueStatus({ due: at(new Date(2026, 11, 20)) }, now)).toBe('later');
    expect(dueStatus({ due: at(new Date(2026, 11, 14)), dueComplete: true }, now)).toBe('complete');
  });

  it('formate en français', () => {
    expect(formatDue(new Date(2026, 11, 15, 14, 30), now)).toBe('15 déc. à 14:30');
    expect(formatDue(new Date(2026, 11, 15), now)).toBe('15 déc.');
    expect(formatDue(new Date(2027, 0, 3), now)).toBe('3 janv. 2027');
  });

  it('filtre par échéance', () => {
    const today = { due: at(new Date(2026, 11, 15, 18)) };
    const lastWeek = { due: at(new Date(2026, 11, 7)) };
    expect(matchesDueFilter({}, 'none', now)).toBe(true);
    expect(matchesDueFilter(today, 'today', now)).toBe(true);
    expect(matchesDueFilter(today, 'week', now)).toBe(true);
    expect(matchesDueFilter(lastWeek, 'week', now)).toBe(false);
    expect(matchesDueFilter(lastWeek, 'overdue', now)).toBe(true);
    expect(matchesDueFilter({ ...lastWeek, dueComplete: true }, 'overdue', now)).toBe(false);
    expect(matchesDueFilter(lastWeek, 'month', now)).toBe(true);
  });

  it('combine jour et heure, déplace en gardant l’heure', () => {
    const iso = combineDateTime(new Date(2026, 11, 20), '09:45');
    expect(new Date(iso).getHours()).toBe(9);
    expect(new Date(iso).getMinutes()).toBe(45);
    const moved = new Date(moveToDay(iso, new Date(2026, 11, 22)));
    expect([moved.getDate(), moved.getHours(), moved.getMinutes()]).toEqual([22, 9, 45]);
  });

  it('construit les grilles en commençant le lundi', () => {
    expect(monthGrid(now)).toHaveLength(42);
    expect(monthGrid(now)[0]?.getDay()).toBe(1);
    expect(weekDays(now)[0]?.getDate()).toBe(14);
  });
});
