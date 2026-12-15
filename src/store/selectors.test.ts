import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from './actions';
import {
  selectArchivedCards,
  selectBoardLists,
  selectFilterCount,
  selectFilteredBoardCards,
  selectFilteredListCards,
  selectListCards,
  selectMyCards,
  selectStarredBoards,
} from './selectors';
import { checklistProgress, searchAll } from './selectorsExtra';
import { ME, boardWithLists, resetAs, state, titles, type Fixture } from '@/test/setup';
import type { ID } from '@/types';

let fx: Fixture;
let urgent: ID;

beforeEach(() => {
  resetAs(ME);
  fx = boardWithLists();
  urgent = actions.createLabel(fx.boardId, { name: 'Urgent', color: 'red' })!;
  const a = actions.createCard({ listId: fx.todo, title: 'Écrire la doc' })!;
  actions.createCard({ listId: fx.todo, title: 'Relire' });
  const c = actions.createCard({ listId: fx.doing, title: 'Corriger le bogue' })!;
  actions.toggleCardLabel(a, urgent);
  actions.toggleCardMember(c, ME);
  actions.setCardDates(c, { due: new Date(Date.now() - 3_600_000).toISOString() });
});

describe('sélecteurs et filtres', () => {
  it('renvoie des références stables tant que rien ne change', () => {
    const s = state();
    expect(selectListCards(s, fx.todo)).toBe(selectListCards(s, fx.todo));
    expect(selectBoardLists(s, fx.boardId)).toBe(selectBoardLists(s, fx.boardId));
    expect(selectFilterCount(s, fx.boardId)).toBe(selectFilterCount(s, fx.boardId));
    const before = selectListCards(state(), fx.todo);
    actions.renameList(fx.done, 'Fini');
    expect(selectListCards(state(), fx.todo)).toBe(before);
    expect(selectArchivedCards(state(), fx.boardId)).toBe(selectArchivedCards(state(), 'autre'));
  });

  it('applique le filtre du tableau et compte les résultats', () => {
    expect(selectFilterCount(state(), fx.boardId)).toEqual({ matching: 3, total: 3 });
    actions.setFilter(fx.boardId, { keyword: 'ecrire' });
    expect(titles(selectFilteredListCards(state(), fx.todo))).toEqual(['Écrire la doc']);
    expect(selectFilterCount(state(), fx.boardId)).toEqual({ matching: 1, total: 3 });
    actions.setFilter(fx.boardId, { keyword: '' });
    actions.toggleFilterValue(fx.boardId, 'labelIds', urgent);
    actions.toggleFilterValue(fx.boardId, 'memberIds', ME);
    expect(titles(selectFilteredBoardCards(state(), fx.boardId))).toEqual([]);
    actions.toggleFilterValue(fx.boardId, 'memberIds', ME);
    actions.toggleFilterValue(fx.boardId, 'labelIds', urgent);
    actions.toggleFilterValue(fx.boardId, 'due', 'overdue');
    expect(titles(selectFilteredBoardCards(state(), fx.boardId))).toEqual(['Corriger le bogue']);
    actions.clearFilter(fx.boardId);
    expect(selectFilteredListCards(state(), fx.todo)).toBe(selectListCards(state(), fx.todo));
  });

  it('liste mes cartes, les favoris et la recherche globale', () => {
    expect(titles(selectMyCards(state()))).toEqual(['Corriger le bogue']);
    actions.toggleStar(fx.boardId);
    expect(titles(selectStarredBoards(state()))).toEqual(['Projet']);
    const res = searchAll(state(), 'projet');
    expect(titles(res.boards)).toEqual(['Projet']);
    expect(titles(searchAll(state(), 'BOGUE').cards)).toEqual(['Corriger le bogue']);
  });

  it('calcule la progression des checklists', () => {
    expect(
      checklistProgress({
        checklists: [{ id: 'x', title: 't', hideCompleted: false, items: [{ id: 'a', text: 'a', done: true }, { id: 'b', text: 'b', done: false }] }],
      }),
    ).toEqual({ done: 1, total: 2, percent: 50 });
  });
});
