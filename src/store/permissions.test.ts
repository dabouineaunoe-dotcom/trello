import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from './actions';
import { can } from './hooks';
import { selectBoard, selectCard, selectOpenBoards } from './selectors';
import { searchAll } from './selectorsExtra';
import { useStore } from './store';
import { BOB, CAROL, ME, boardWithLists, resetAs, state, switchUser, type Fixture } from '@/test/setup';
import { toastStore } from '@/ui/Toast/toastStore';
import type { ID } from '@/types';

let fx: Fixture;
let card: ID;
const lastToast = () => toastStore.getState().items.at(-1);

beforeEach(() => {
  resetAs(ME);
  fx = boardWithLists();
  card = actions.createCard({ listId: fx.todo, title: 'Secret' })!;
  actions.setMemberRole(fx.boardId, BOB, 'member');
  actions.setMemberRole(fx.boardId, CAROL, 'observer');
  toastStore.setState({ items: [] });
});

describe('droits par tableau (SPEC §5.7)', () => {
  it('can() suit les rôles', () => {
    expect(can(fx.boardId, 'board.admin')).toBe(true);
    switchUser(BOB);
    expect(can(fx.boardId, 'board.admin')).toBe(false);
    expect(can(fx.boardId, 'card.edit')).toBe(true);
    switchUser(CAROL);
    expect(can(fx.boardId, 'card.edit')).toBe(false);
    expect(can(fx.boardId, 'comment')).toBe(true);
    switchUser('inconnuXXXXX');
    expect(can(fx.boardId, 'comment')).toBe(false);
  });

  it('un observateur ne modifie rien mais commente et suit ; refus = no-op + toast', () => {
    switchUser(CAROL);
    const before = state().cards;
    expect(actions.createCard({ listId: fx.todo, title: 'Non' })).toBeNull();
    actions.updateCard(card, { title: 'Piraté' });
    actions.archiveCard(card);
    expect(state().cards).toBe(before);
    expect(lastToast()?.tone).toBe('error');
    expect(actions.addComment(card, 'Je peux commenter')).toBeTruthy();
    actions.toggleWatch(card);
    expect(state().cards[card]?.watchers).toEqual([CAROL]);
  });

  it('un membre édite les cartes et les listes mais pas les réglages', () => {
    switchUser(BOB);
    expect(actions.createList(fx.boardId, 'Nouvelle')).toBeTruthy();
    actions.updateCard(card, { title: 'Renommée' });
    expect(state().cards[card]?.title).toBe('Renommée');
    const before = state().boards[fx.boardId];
    actions.updateBoard(fx.boardId, { title: 'Non' });
    actions.closeBoard(fx.boardId);
    actions.setMemberRole(fx.boardId, BOB, 'admin');
    expect(state().boards[fx.boardId]).toBe(before);
  });

  it('chacun ne modifie que ses propres commentaires', () => {
    const mine = actions.addComment(card, 'à moi')!;
    switchUser(BOB);
    actions.editComment(card, mine, 'modifié');
    actions.deleteComment(card, mine);
    expect(state().cards[card]?.comments[0]?.text).toBe('à moi');
  });

  it('garde toujours au moins un administrateur', () => {
    expect(actions.setMemberRole(fx.boardId, ME, 'member')).toEqual({ ok: false, reason: 'last_admin' });
    expect(actions.removeMember(fx.boardId, ME)).toEqual({ ok: false, reason: 'last_admin' });
    actions.setMemberRole(fx.boardId, BOB, 'admin');
    expect(actions.setMemberRole(fx.boardId, ME, 'member')).toEqual({ ok: true });
    expect(state().boards[fx.boardId]?.roles[ME]).toBe('member');
  });

  it('retirer un membre le retire aussi de ses cartes ; on peut quitter soi-même', () => {
    actions.toggleCardMember(card, BOB);
    actions.removeMember(fx.boardId, BOB);
    expect(state().cards[card]?.memberIds).toEqual([]);
    expect(state().boards[fx.boardId]?.memberIds).not.toContain(BOB);
    switchUser(CAROL);
    expect(actions.removeMember(fx.boardId, CAROL)).toEqual({ ok: true });
  });

  it('assigner une personne extérieure l’ajoute au tableau (admin seulement)', () => {
    actions.toggleCardMember(card, 'nouveauXXXXX');
    expect(state().boards[fx.boardId]?.roles.nouveauXXXXX).toBe('member');
    switchUser(BOB);
    actions.toggleCardMember(card, 'autreXXXXXXX');
    expect(state().boards[fx.boardId]?.roles.autreXXXXXXX).toBeUndefined();
  });

  it('un tableau privé n’est visible que de ses membres', () => {
    actions.updateBoard(fx.boardId, { visibility: 'private' });
    switchUser('etrangerXXXX');
    expect(selectBoard(state(), fx.boardId)).toBeUndefined();
    expect(selectCard(state(), card)).toBeUndefined();
    expect(selectOpenBoards(state())).toEqual([]);
    expect(searchAll(state(), 'secret').cards).toEqual([]);
    expect(actions.copyBoard(fx.boardId)).toBeNull();
    switchUser(CAROL);
    expect(selectBoard(state(), fx.boardId)?.id).toBe(fx.boardId);
    expect(searchAll(state(), 'secret').cards).toHaveLength(1);
  });

  it('un tableau « espace de travail » est visible de tous mais modifiable par ses membres seulement', () => {
    switchUser('etrangerXXXX');
    expect(selectBoard(state(), fx.boardId)?.id).toBe(fx.boardId);
    expect(actions.createCard({ listId: fx.todo, title: 'Non' })).toBeNull();
    expect(actions.addComment(card, 'Non')).toBeNull();
  });

  it('la lecture seule de la page bloque les données partagées mais pas les préférences', () => {
    useStore.setState((s) => ({ sync: { ...s.sync, readOnly: true } }));
    expect(can(fx.boardId, 'card.edit')).toBe(false);
    expect(actions.createCard({ listId: fx.todo, title: 'Non' })).toBeUndefined();
    actions.setTheme('dark');
    expect(state().prefs.theme).toBe('dark');
  });
});
