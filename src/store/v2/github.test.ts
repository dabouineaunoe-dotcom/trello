import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from '../actions';
import { commit } from '../store';
import { selectCardByRef, selectCardRef, selectGithubConfig, selectIsWatchingBoard, selectIsWatchingList, selectWatchSource } from './selectorsV2';
import { normalizeCard } from '@/lib/normalize';
import { BOB, CAROL, ME, boardWithLists, resetAs, state, switchUser, type Fixture } from '@/test/setup';
import type { ID } from '@/types';

let fx: Fixture;
let card: ID;

beforeEach(() => {
  resetAs(ME);
  fx = boardWithLists('Kanban équipe');
  actions.setMemberRole(fx.boardId, BOB, 'member');
  card = actions.createCard({ listId: fx.todo, title: 'Login' })!;
});

describe('numéros et références (SPEC §11)', () => {
  it('attribue préfixe et numéros à la création, uniques par tableau', () => {
    expect(state().boards[fx.boardId]?.key).toBe('KE');
    const second = actions.createCard({ listId: fx.doing, title: 'Deux' })!;
    const [a, b] = actions.createCards(fx.todo, ['Trois', 'Quatre']) ?? [];
    expect([card, second, a!, b!].map((id) => state().cards[id]?.number)).toEqual([1, 2, 3, 4]);
    const other = boardWithLists('Kanban équipe');
    expect(state().boards[other.boardId]?.key).toBe('KE2');
    const x = actions.createCard({ listId: other.todo, title: 'X' })!;
    expect(state().cards[x]?.number).toBe(1);
    expect(selectCardRef(state(), second)).toBe('KE-2');
    expect(selectCardByRef(state(), 'KE2-1')?.title).toBe('X');
  });

  it('copie et déplacement inter-tableaux : nouveau numéro', () => {
    const copy = actions.copyCard(card, { listId: fx.todo })!;
    expect(state().cards[copy]?.number).toBe(2);
    const other = boardWithLists('Autre');
    actions.createCard({ listId: other.todo, title: 'Y' });
    actions.moveCard(card, { listId: other.todo });
    expect(state().cards[card]?.number).toBe(2);
    actions.moveCard(card, { listId: other.doing });
    expect(state().cards[card]?.number).toBe(2);
  });

  it('setBoardKey : admin, forme valide, unique', () => {
    expect(actions.setBoardKey(fx.boardId, 'k4l')).toBe(true);
    expect(selectCardRef(state(), card)).toBe('K4L-1');
    const other = boardWithLists('Autre');
    expect(actions.setBoardKey(other.boardId, 'K4L')).toBe(false);
    expect(actions.setBoardKey(other.boardId, '4AB')).toBe(false);
    switchUser(BOB);
    expect(actions.setBoardKey(fx.boardId, 'BOB')).toBeFalsy();
  });

  it('lit un numéro enregistré, ignore un numéro invalide', () => {
    const base = { ...state().cards[card] };
    expect(normalizeCard({ ...base, number: 7 })?.number).toBe(7);
    expect(normalizeCard({ ...base, number: -1 })?.number).toBeUndefined();
    expect(normalizeCard({ ...base, number: '3' })?.number).toBeUndefined();
  });
});

describe('liens GitHub', () => {
  it('lie une URL https github.com, refuse doublon et invalide, délie', () => {
    expect(actions.linkGithubUrl(card, 'https://github.com/acme/app/pull/12')).toEqual({ ok: true, url: 'https://github.com/acme/app/pull/12' });
    expect(actions.linkGithubUrl(card, 'https://github.com/acme/app/pull/12#x')).toEqual({ ok: false, reason: 'duplicate' });
    expect(actions.linkGithubUrl(card, 'http://github.com/acme/app/pull/1')).toEqual({ ok: false, reason: 'invalid' });
    expect(state().cards[card]?.github?.links[0]).toMatchObject({ kind: 'pr', repo: 'acme/app', number: 12, state: 'unknown', source: 'manual' });
    switchUser(CAROL);
    expect(actions.linkGithubUrl(card, 'https://github.com/acme/app/issues/1')).toEqual({ ok: false, reason: 'forbidden' });
    switchUser(ME);
    actions.unlinkGithub(card, 'https://github.com/acme/app/pull/12');
    expect(state().cards[card]?.github).toBeUndefined();
  });

  it('un passage de PR à « fusionnée » (écrit par la tâche) déclenche les règles', () => {
    actions.createAutomation(fx.boardId, { name: 'PR', trigger: { type: 'github.pr', state: 'merged' }, actions: [{ type: 'moveToList', listId: fx.done }] });
    actions.linkGithubUrl(card, 'https://github.com/acme/app/pull/12');
    // Simule la mise à jour de `Card.github` par la tâche planifiée, appliquée comme une modification.
    const links = state().cards[card]!.github!.links.map((l) => ({ ...l, state: 'merged' as const }));
    commit((d) => {
      const c = d.cards[card];
      if (c) c.github = { links };
    });
    expect(state().cards[card]?.listId).toBe(fx.done);
  });

  it('réglages du tableau (admin)', () => {
    actions.setGithubConfig(fx.boardId, { repos: ['acme/app', 'https://github.com/acme/api', 'nope'], rules: { prMergedListId: fx.done, prMergedComplete: true, prOpenedListId: 'inconnueXXXX' } });
    expect(selectGithubConfig(state(), fx.boardId)).toMatchObject({ boardId: fx.boardId, repos: ['acme/app', 'acme/api'], rules: { prMergedListId: fx.done, prMergedComplete: true } });
    actions.setGithubConfig(fx.boardId, { rules: { prMergedComplete: null } });
    expect(selectGithubConfig(state(), fx.boardId)?.rules).toEqual({ prMergedListId: fx.done });
    switchUser(BOB);
    actions.setGithubConfig(fx.boardId, { repos: [] });
    expect(selectGithubConfig(state(), fx.boardId)?.repos).toHaveLength(2);
  });
});

describe('suivi de liste et de tableau, M’assigner', () => {
  it('bascule et source du suivi', () => {
    switchUser(BOB);
    actions.toggleListWatch(fx.todo);
    expect(selectIsWatchingList(state(), fx.todo)).toBe(true);
    expect(selectWatchSource(state(), card)).toBe('list');
    actions.toggleBoardWatch(fx.boardId, true);
    expect(selectIsWatchingBoard(state(), fx.boardId)).toBe(true);
    actions.toggleListWatch(fx.todo);
    expect(selectWatchSource(state(), card)).toBe('board');
    actions.assignMe(card);
    expect(state().cards[card]?.memberIds).toEqual([BOB]);
    actions.assignMe(card, false);
    expect(state().cards[card]?.memberIds).toEqual([]);
  });
});

