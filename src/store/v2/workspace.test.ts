import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from '../actions';
import { selectBoardCards, selectBoardLists } from '../selectors';
import { selectMyCardRows, selectWorkspaceRows } from './selectorsV2';
import { buildDashboard, buildTimeline, shiftDates, timelineBar } from '@/lib/insights';
import { EMPTY_WORKSPACE_FILTER, dueBucket, filterRows, groupMyCards, groupRows } from '@/lib/workspace';
import { BOB, CAROL, ME, boardWithLists, resetAs, state, switchUser, type Fixture } from '@/test/setup';
import type { ID } from '@/types';

const NOW = new Date('2026-12-16T10:00:00.000Z'); // mercredi
let a: Fixture;
let b: Fixture;
let label: ID;
let ids: Record<string, ID>;

beforeEach(() => {
  resetAs(ME);
  a = boardWithLists('Alpha');
  b = boardWithLists('Bêta');
  label = actions.createLabel(a.boardId, { name: 'Bug', color: 'red' })!;
  actions.setMemberRole(a.boardId, BOB, 'member');
  ids = {
    late: actions.createCard({ listId: a.todo, title: 'En retard', due: '2026-12-10T09:00:00.000Z', memberIds: [ME] })!,
    today: actions.createCard({ listId: a.doing, title: 'Aujourd’hui', due: '2026-12-16T18:00:00.000Z', memberIds: [ME, BOB], labelIds: [label] })!,
    week: actions.createCard({ listId: b.todo, title: 'Semaine', start: '2026-12-15T09:00:00.000Z', due: '2026-12-19T09:00:00.000Z', memberIds: [ME] })!,
    later: actions.createCard({ listId: b.todo, title: 'Plus tard', due: '2027-02-01T09:00:00.000Z' })!,
    none: actions.createCard({ listId: b.doing, title: 'Sans date', memberIds: [ME] })!,
  };
  actions.setDueComplete(actions.createCard({ listId: a.done, title: 'Finie', due: '2026-12-01T09:00:00.000Z', memberIds: [ME] })!, true);
  const archived = actions.createCard({ listId: a.todo, title: 'Archivée' })!;
  actions.archiveCard(archived);
});

describe('Espace de travail (SPEC §8)', () => {
  it('toutes les cartes visibles avec tableau et liste, hors archives et tableaux privés d’autrui', () => {
    const rows = selectWorkspaceRows(state());
    expect(rows.map((r) => r.card.title)).toEqual(['En retard', 'Aujourd’hui', 'Finie', 'Semaine', 'Plus tard', 'Sans date']);
    expect(rows[0]).toMatchObject({ board: { title: 'Alpha' }, list: { title: 'À faire' } });
    expect(selectWorkspaceRows(state())).toBe(rows);
    actions.updateBoard(b.boardId, { visibility: 'private' });
    switchUser(CAROL);
    expect(selectWorkspaceRows(state()).map((r) => r.board.title)).not.toContain('Bêta');
  });

  it('filtres : tableaux, membres, étiquettes, mes cartes, terminées, échéance, mot-clé', () => {
    const rows = selectWorkspaceRows(state());
    const titles = (f: Partial<typeof EMPTY_WORKSPACE_FILTER>) => filterRows(rows, { ...EMPTY_WORKSPACE_FILTER, ...f }, ME, NOW).map((r) => r.card.title);
    expect(titles({ boardIds: [b.boardId] })).toEqual(['Semaine', 'Plus tard', 'Sans date']);
    expect(titles({ memberIds: [BOB] })).toEqual(['Aujourd’hui']);
    expect(titles({ labelIds: [label] })).toEqual(['Aujourd’hui']);
    expect(titles({ mine: true, completion: 'incomplete' })).toEqual(['En retard', 'Aujourd’hui', 'Semaine', 'Sans date']);
    expect(titles({ completion: 'complete' })).toEqual(['Finie']);
    expect(titles({ due: ['overdue'] })).toEqual(['En retard']);
    expect(titles({ keyword: 'bêta sans' })).toEqual(['Sans date']);
  });

  it('regroupements', () => {
    const rows = selectWorkspaceRows(state());
    expect(groupRows(rows, 'board', NOW).map((g) => [g.label, g.rows.length])).toEqual([
      ['Alpha', 3],
      ['Bêta', 3],
    ]);
    expect(groupRows(rows, 'list', NOW)[0]?.label).toBe('Alpha › À faire');
    expect(groupRows(rows, 'member', NOW).map((g) => [g.key, g.rows.length])).toEqual([
      [ME, 5],
      [BOB, 1],
      ['', 1],
    ].sort((x, y) => (x[0] === '' ? 1 : y[0] === '' ? -1 : 0)));
    expect(groupRows(rows, 'label', NOW).map((g) => g.label)).toEqual(['Bug', 'Sans étiquette']);
    expect(groupRows(rows, 'due', NOW).map((g) => g.key)).toEqual(['overdue', 'today', 'week', 'later', 'none', 'complete']);
    expect(groupRows(rows, 'none', NOW)[0]?.rows).toHaveLength(6);
  });

  it('Mes cartes groupées par échéance', () => {
    expect(selectMyCardRows(state())).toHaveLength(5);
    const groups = groupMyCards(selectMyCardRows(state()), NOW);
    expect(groups.map((g) => [g.label, g.rows.map((r) => r.card.title)])).toEqual([
      ['En retard', ['En retard']],
      ['Aujourd’hui', ['Aujourd’hui']],
      ['Cette semaine', ['Semaine']],
      ['Sans date', ['Sans date']],
    ]);
    expect(groupMyCards(selectMyCardRows(state()), NOW, { includeComplete: true }).at(-1)?.bucket).toBe('complete');
    expect(dueBucket({ due: '2026-12-21T09:00:00.000Z', dueComplete: false }, NOW)).toBe('later');
  });
});

describe('Chronologie', () => {
  it('barres début→échéance, jalons, sans date à part, regroupements', () => {
    const board = state().boards[b.boardId]!;
    const data = buildTimeline(selectBoardCards(state(), b.boardId), board, selectBoardLists(state(), b.boardId), 'list');
    expect(data.undated.map((c) => c.title)).toEqual(['Sans date']);
    expect(data.groups.map((g) => [g.label, g.bars.map((x) => x.card.title)])).toEqual([['À faire', ['Semaine', 'Plus tard']]]);
    expect(data.groups[0]?.bars[0]).toMatchObject({ start: '2026-12-15T09:00:00.000Z', end: '2026-12-19T09:00:00.000Z', milestone: false });
    expect(data.groups[0]?.bars[1]?.milestone).toBe(true);
    expect(data.range).toEqual({ start: '2026-12-15T09:00:00.000Z', end: '2027-02-01T09:00:00.000Z' });
    const byMember = buildTimeline(selectBoardCards(state(), b.boardId), board, [], 'member');
    expect(byMember.groups.map((g) => g.key)).toEqual([ME, '']);
    expect(timelineBar({ ...state().cards[ids.week!]!, start: '2026-12-20T00:00:00.000Z' })?.start).toBe('2026-12-19T09:00:00.000Z');
  });

  it('glisser et redimensionner', () => {
    const card = { start: '2026-12-15T09:00:00.000Z', due: '2026-12-19T09:00:00.000Z' };
    const day = 86_400_000;
    expect(shiftDates(card, day)).toEqual({ start: '2026-12-16T09:00:00.000Z', due: '2026-12-20T09:00:00.000Z' });
    expect(shiftDates(card, -day, 'end')).toEqual({ due: '2026-12-18T09:00:00.000Z' });
    expect(shiftDates(card, 10 * day, 'start')).toEqual({ start: '2026-12-19T09:00:00.000Z' });
    expect(shiftDates({ due: card.due }, day)).toEqual({ due: '2026-12-20T09:00:00.000Z' });
  });
});

describe('Tableau de bord', () => {
  it('agrège par liste, membre, étiquette, statut, terminées par semaine', () => {
    const board = state().boards[a.boardId]!;
    const cards = selectBoardCards(state(), a.boardId);
    const data = buildDashboard(cards, board, selectBoardLists(state(), a.boardId), Object.values(state().activity), NOW, 4);
    expect(data.total).toBe(3);
    expect(data.byList.map((x) => x.count)).toEqual([1, 1, 1]);
    expect(data.byMember).toEqual([
      { key: ME, label: '', count: 3 },
      { key: BOB, label: '', count: 1 },
    ]);
    expect(data.byLabel).toEqual([
      { key: label, label: 'Bug', count: 1, color: 'red', shade: 'base' },
      { key: '', label: 'Sans étiquette', count: 2 },
    ]);
    expect(Object.fromEntries(data.byDueStatus.map((x) => [x.key, x.count]))).toEqual({ overdue: 1, soon: 1, later: 0, complete: 1, none: 0 });
    // Terminée « maintenant » (horloge réelle) : comptée dans la semaine courante.
    const live = buildDashboard(cards, board, [], Object.values(state().activity), new Date(), 4);
    expect(live.completedByWeek).toHaveLength(4);
    expect(live.completedByWeek.map((w) => w.count)).toEqual([0, 0, 0, 1]);
  });
});
