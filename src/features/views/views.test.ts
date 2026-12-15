import { beforeEach, describe, expect, it } from 'vitest';
import { cardsByDay, dayKey, daySummaryLabel, dueOnDay, eventsByDay, parseDayKey } from './calendarModel';
import { nextSort, sortCards } from './tableSort';
import { actions, useStore } from '@/store';
import { boardWithLists, resetAs, titles } from '@/test/setup';
import type { Board, Card, ID } from '@/types';

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).toISOString();

describe('tableSort', () => {
  let board: Board;
  let cards: Card[];

  beforeEach(() => {
    resetAs();
    const { boardId, todo, doing } = boardWithLists();
    const label = actions.createLabel(boardId, { name: 'Zèbre', color: 'red' }) as ID;
    const field = actions.createCustomField(boardId, { name: 'Points', type: 'number' }) as ID;
    const a = actions.createCard({ listId: doing, title: 'banane', due: local(2026, 12, 20) }) as ID;
    const b = actions.createCard({ listId: todo, title: 'Ananas' }) as ID;
    const c = actions.createCard({ listId: todo, title: 'cerise', due: local(2026, 12, 10) }) as ID;
    actions.toggleCardLabel(a, label, true);
    actions.setCardCustomField(c, field, 8);
    actions.setCardCustomField(a, field, 13);
    const s = useStore.getState();
    board = s.boards[boardId]!;
    cards = [s.cards[b]!, s.cards[c]!, s.cards[a]!];
  });

  const lists = () => Object.values(useStore.getState().lists).sort((x, y) => x.pos - y.pos);

  it('sans tri : ordre du tableau', () => {
    expect(titles(sortCards(cards, null, board, lists()))).toEqual(['Ananas', 'cerise', 'banane']);
  });

  it('titre : alphabétique insensible à la casse, dans les deux sens', () => {
    expect(titles(sortCards(cards, { key: 'title', dir: 'asc' }, board, lists()))).toEqual(['Ananas', 'banane', 'cerise']);
    expect(titles(sortCards(cards, { key: 'title', dir: 'desc' }, board, lists()))).toEqual(['cerise', 'banane', 'Ananas']);
  });

  it('échéance et champs : valeurs vides toujours à la fin', () => {
    expect(titles(sortCards(cards, { key: 'due', dir: 'asc' }, board, lists()))).toEqual(['cerise', 'banane', 'Ananas']);
    expect(titles(sortCards(cards, { key: 'due', dir: 'desc' }, board, lists()))).toEqual(['banane', 'cerise', 'Ananas']);
    const field = board.customFields[0]!;
    expect(titles(sortCards(cards, { key: `cf:${field.id}`, dir: 'desc' }, board, lists()))).toEqual(['banane', 'cerise', 'Ananas']);
    expect(titles(sortCards(cards, { key: 'labels', dir: 'asc' }, board, lists()))).toEqual(['banane', 'Ananas', 'cerise']);
  });

  it('liste : ordre des listes', () => {
    expect(titles(sortCards(cards, { key: 'list', dir: 'desc' }, board, lists()))).toEqual(['banane', 'Ananas', 'cerise']);
  });

  it('nextSort : croissant → décroissant → aucun', () => {
    const one = nextSort(null, 'due');
    expect(one).toEqual({ key: 'due', dir: 'asc' });
    const two = nextSort(one, 'due');
    expect(two).toEqual({ key: 'due', dir: 'desc' });
    expect(nextSort(two, 'due')).toBeNull();
    expect(nextSort(two, 'title')).toEqual({ key: 'title', dir: 'asc' });
  });
});

describe('calendarModel', () => {
  const card = (id: string, due?: string): Card => ({ id, title: id, due } as unknown as Card);

  it('dayKey / parseDayKey : jour local', () => {
    expect(dayKey(new Date(2026, 11, 5, 23, 30))).toBe('2026-12-05');
    expect(parseDayKey('2026-12-05')?.getDate()).toBe(5);
    expect(parseDayKey('nimporte')).toBeNull();
  });

  it('cardsByDay : groupé par jour local, trié par heure, cartes sans date ignorées', () => {
    const map = cardsByDay([card('b', local(2026, 12, 15, 18)), card('a', local(2026, 12, 15, 9)), card('z'), card('c', local(2026, 12, 16))]);
    expect(map.get('2026-12-15')?.map((c) => c.id)).toEqual(['a', 'b']);
    expect(map.get('2026-12-16')?.map((c) => c.id)).toEqual(['c']);
    expect([...map.keys()]).toHaveLength(2);
  });

  it('eventsByDay : un événement sur plusieurs jours apparaît chaque jour (fin exclue)', () => {
    const map = eventsByDay([
      { id: 'x', calendarId: 'c', title: 'x', allDay: true, start: local(2026, 12, 14), end: local(2026, 12, 16) },
      { id: 'y', calendarId: 'c', title: 'y', allDay: false, start: local(2026, 12, 15, 10), end: local(2026, 12, 15, 11) },
    ]);
    expect(map.get('2026-12-14')?.map((e) => e.id)).toEqual(['x']);
    expect(map.get('2026-12-15')?.map((e) => e.id)).toEqual(['x', 'y']);
    expect(map.has('2026-12-16')).toBe(false);
  });

  it('dueOnDay : garde l’heure, 18:00 par défaut', () => {
    expect(new Date(dueOnDay(local(2026, 12, 1, 9, 45), new Date(2026, 11, 20))).toISOString()).toBe(local(2026, 12, 20, 9, 45));
    expect(dueOnDay(undefined, new Date(2026, 11, 20))).toBe(local(2026, 12, 20, 18));
  });
});

describe('daySummaryLabel', () => {
  it('compte les cartes (et les événements) au singulier comme au pluriel', () => {
    expect(daySummaryLabel(1, 0)).toBe('1 carte');
    expect(daySummaryLabel(4, 0)).toBe('4 cartes');
    expect(daySummaryLabel(2, 1)).toBe('2 cartes et 1 événement');
    expect(daySummaryLabel(0, 3)).toBe('3 événements');
  });
});
