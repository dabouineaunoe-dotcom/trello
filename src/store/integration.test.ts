/** Bogues d'intégration corrigés (revue transverse) : un test par bogue. */
import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from './actions';
import { selectCan, selectLinkedCards } from './selectors';
import { normalizePrefs } from '@/lib/normalizePrefs';
import { BOB, ME, boardWithLists, resetAs, state, switchUser, titles, type Fixture } from '@/test/setup';
import type { ID } from '@/types';

let fx: Fixture;

beforeEach(() => {
  resetAs(ME);
  fx = boardWithLists();
});

describe('droits : aucune fuite d’un tableau privé', () => {
  let open: ID;
  let secret: ID;

  beforeEach(() => {
    actions.updateBoard(fx.boardId, { visibility: 'workspace' });
    const priv = boardWithLists('Privé');
    actions.updateBoard(priv.boardId, { visibility: 'private' });
    open = actions.createCard({ listId: fx.todo, title: 'Carte publique' })!;
    secret = actions.createCard({ listId: priv.todo, title: 'Plan secret' })!;
    expect(actions.linkCards(open, secret)).toBe(true);
  });

  it('« Cartes liées » ne montre pas une carte d’un tableau privé à un non-membre', () => {
    expect(titles(selectLinkedCards(state(), open))).toEqual(['Plan secret']);
    switchUser(BOB);
    expect(titles(selectLinkedCards(state(), open))).toEqual([]);
  });

  it('l’export d’un tableau privé est refusé à un non-membre', () => {
    const privateId = state().cards[secret]!.boardId;
    expect(actions.exportBoard(privateId)).toContain('Plan secret');
    switchUser(BOB);
    expect(actions.exportBoard(privateId)).toBeNull();
    expect(actions.exportBoard(fx.boardId)).toContain('Carte publique');
  });
});

describe('repli des listes : préférence d’affichage privée', () => {
  it('un observateur replie et déplie une liste sans modifier le tableau', () => {
    actions.setMemberRole(fx.boardId, BOB, 'observer');
    const before = state().lists[fx.todo];
    switchUser(BOB);
    actions.setListCollapsed(fx.todo, true);
    expect(state().prefs.collapsedListIds).toEqual([fx.todo]);
    expect(state().lists[fx.todo]).toBe(before);
    actions.setListCollapsed(fx.todo, false);
    expect(state().prefs.collapsedListIds).toEqual([]);
  });

  it('les préférences relues gardent les listes repliées (et ignorent les ids invalides)', () => {
    expect(normalizePrefs({ collapsedListIds: ['abcdefABCDEF', 42, '../x'] }).collapsedListIds).toEqual(['abcdefABCDEF']);
    expect(normalizePrefs({}).collapsedListIds).toEqual([]);
  });
});

describe('tableau fermé : lecture seule partout (interface ET actions)', () => {
  it('can() refuse la modification des cartes et les actions sont sans effet ; l’admin peut rouvrir', () => {
    const card = actions.createCard({ listId: fx.todo, title: 'Avant fermeture' })!;
    actions.closeBoard(fx.boardId);
    expect(selectCan(state(), fx.boardId, 'card.edit')).toBe(false);
    expect(selectCan(state(), fx.boardId, 'comment')).toBe(false);
    expect(selectCan(state(), fx.boardId, 'board.admin')).toBe(true);
    actions.updateCard(card, { title: 'Après fermeture' });
    expect(actions.createCard({ listId: fx.todo, title: 'Nouvelle' })).toBeFalsy();
    expect(state().cards[card]?.title).toBe('Avant fermeture');
    actions.reopenBoard(fx.boardId);
    actions.updateCard(card, { title: 'Après réouverture' });
    expect(state().cards[card]?.title).toBe('Après réouverture');
  });
});
