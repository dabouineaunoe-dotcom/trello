import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from '../actions';
import { selectNotificationGroups, selectNotifications, selectUnreadCount } from './selectorsV2';
import { clearPeopleCache, rememberPeople } from './peopleCache';
import { BOB, CAROL, ME, boardWithLists, resetAs, state, switchUser, type Fixture } from '@/test/setup';
import type { AppNotification, ID } from '@/types';

let fx: Fixture;
let card: ID;

const notesOf = (userId: string): AppNotification[] => Object.values(state().notifications).filter((n) => n.userId === userId);

beforeEach(() => {
  resetAs(ME);
  clearPeopleCache();
  fx = boardWithLists();
  actions.setMemberRole(fx.boardId, BOB, 'member');
  actions.setMemberRole(fx.boardId, CAROL, 'observer');
  card = actions.createCard({ listId: fx.todo, title: 'Écrire la doc' })!;
});

describe('notifications créées par le store (SPEC §9)', () => {
  it('assignation : notifie l’assigné, jamais l’acteur', () => {
    actions.toggleCardMember(card, BOB, true);
    actions.toggleCardMember(card, ME, true);
    const bob = notesOf(BOB);
    expect(bob).toHaveLength(1);
    expect(bob[0]).toMatchObject({ type: 'assigned', boardId: fx.boardId, cardId: card, actorId: ME, read: false });
    expect(bob[0]?.data).toMatchObject({ card: 'Écrire la doc', board: 'Projet', list: 'À faire' });
    expect(notesOf(ME)).toHaveLength(0);
  });

  it('commentaire : suiveurs + assignés ; mention l’emporte, sans doublon', () => {
    rememberPeople([{ id: CAROL, name: 'Carole Dupont' }]);
    actions.toggleCardMember(card, BOB, true);
    actions.toggleWatch(card, true); // moi : acteur, exclu
    switchUser(CAROL);
    actions.addComment(card, 'Bonjour');
    expect(notesOf(BOB).map((n) => n.type)).toEqual(['assigned', 'comment']);
    expect(notesOf(ME).map((n) => n.type)).toEqual(['comment']);
    expect(notesOf(ME)[0]?.data.excerpt).toBe('Bonjour');
    switchUser(ME);
    actions.addComment(card, 'Vu @carole dupont, merci', { mentionIds: [BOB] });
    expect(notesOf(CAROL).map((n) => n.type)).toEqual(['mention']);
    expect(notesOf(BOB).filter((n) => n.type === 'mention')).toHaveLength(1);
    expect(notesOf(BOB).filter((n) => n.type === 'comment')).toHaveLength(1);
  });

  it('mention dans la description : seulement les nouvelles mentions', () => {
    rememberPeople([{ id: BOB, name: 'Bob' }]);
    actions.updateCard(card, { description: 'Pour @Bob' });
    actions.updateCard(card, { description: 'Pour @Bob, relu' });
    expect(notesOf(BOB).map((n) => n.type)).toEqual(['mention']);
  });

  it('déplacement, terminée, checklist complétée → suiveurs de la carte, de la liste et du tableau', () => {
    switchUser(BOB);
    actions.toggleListWatch(fx.todo, true);
    switchUser(CAROL);
    actions.toggleBoardWatch(fx.boardId, true);
    switchUser(ME);
    const cl = actions.addChecklist(card, 'Étapes')!;
    const item = actions.addCheckItem(card, cl, 'Un')!;
    actions.updateCheckItem(card, item, { done: true });
    actions.setDueComplete(card, true);
    actions.moveCard(card, { listId: fx.done });
    actions.moveCard(card, { listId: fx.done, index: 0 }); // même liste : rien
    expect(notesOf(CAROL).map((n) => n.type)).toEqual(['checklist', 'completed', 'moved']);
    expect(notesOf(CAROL)[2]?.data).toMatchObject({ fromList: 'À faire', toList: 'Terminé' });
    // Bob suit la liste « À faire » : il est prévenu tant que la carte y est.
    expect(notesOf(BOB).map((n) => n.type)).toEqual(['checklist', 'completed', 'moved']);
  });

  it('ignore les personnes qui ne voient pas le tableau privé', () => {
    actions.updateBoard(fx.boardId, { visibility: 'private' });
    actions.addComment(card, 'x');
    const other = 'daveDDDDDDDD';
    actions.addComment(card, 'y', { mentionIds: [other] });
    expect(notesOf(other)).toHaveLength(0);
  });

  it('suivi automatique selon la préférence', () => {
    resetAs(ME, { autoWatch: true });
    fx = boardWithLists();
    actions.setMemberRole(fx.boardId, BOB, 'member');
    const c = actions.createCard({ listId: fx.todo, title: 'Auto' })!;
    expect(state().cards[c]?.watchers).toEqual([ME]);
    switchUser(BOB);
    actions.setAutoWatch(true);
    actions.addComment(c, 'je suis');
    expect(state().cards[c]?.watchers).toEqual([ME, BOB]);
    expect(notesOf(ME).map((n) => n.type)).toEqual(['comment']);
    switchUser(ME);
    actions.setAutoWatch(false);
    const d = actions.createCard({ listId: fx.todo, title: 'Sans suivi' })!;
    expect(state().cards[d]?.watchers).toEqual([]);
  });

  it('pas d’effets pour les modifications en masse', () => {
    actions.toggleWatch(card, true);
    actions.createCards(fx.todo, Array.from({ length: 30 }, (_, i) => `c${i}`));
    switchUser(BOB);
    actions.moveAllCards(fx.todo, fx.doing);
    expect(notesOf(ME)).toHaveLength(0);
  });
});

describe('lecture des notifications', () => {
  beforeEach(() => {
    actions.toggleCardMember(card, BOB, true);
    const other = actions.createCard({ listId: fx.todo, title: 'Autre' })!;
    actions.toggleCardMember(other, BOB, true);
    actions.addComment(other, 'hé');
    switchUser(BOB);
  });

  it('sélecteurs : les siennes, non lues, groupées par carte, filtrées par préférence', () => {
    // assignée (carte), assignée + commentaire (autre carte)
    expect(selectNotifications(state())).toHaveLength(3);
    expect(selectUnreadCount(state())).toBe(3);
    expect(selectNotificationGroups(state()).map((g) => g.notifications.length).sort()).toEqual([1, 2]);
    actions.setInAppNotificationTypes(['comment']);
    expect(selectNotifications(state())).toHaveLength(1);
    actions.setInAppNotificationTypes(['assigned', 'comment']);
    switchUser(ME);
    expect(selectNotifications(state())).toHaveLength(0);
  });

  it('markRead / markAllRead / delete : seulement les siennes', () => {
    const first = selectNotifications(state()).find((n) => n.cardId !== card);
    actions.markNotificationRead(first!.id);
    expect(selectUnreadCount(state())).toBe(2);
    expect(selectNotificationGroups(state(), true)).toHaveLength(2);
    switchUser(ME);
    actions.markAllNotificationsRead();
    actions.deleteNotification(first!.id);
    expect(state().notifications[first!.id]).toBeDefined();
    switchUser(BOB);
    expect(actions.markAllNotificationsRead({ cardId: card })).toBe(1);
    expect(actions.markAllNotificationsRead({ cardId: card })).toBe(0);
    expect(actions.markAllNotificationsRead()).toBe(1);
    expect(selectUnreadCount(state())).toBe(0);
    actions.deleteNotification(first!.id);
    expect(state().notifications[first!.id]).toBeUndefined();
  });
});
