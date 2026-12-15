import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from './actions';
import { selectBoardLists, selectListCards } from './selectors';
import { ME, boardWithLists, resetAs, state, titles, type Fixture } from '@/test/setup';
import { MIN_POSITION_GAP } from '@/lib/positions';
import { toastStore } from '@/ui/Toast/toastStore';
import type { ID } from '@/types';

let fx: Fixture;
const cardsIn = (listId: ID) => titles(selectListCards(state(), listId));

beforeEach(() => {
  resetAs(ME);
  fx = boardWithLists();
});

describe('tableaux et listes', () => {
  it('crée un tableau dont le créateur est admin, et le marque récent', () => {
    const board = state().boards[fx.boardId]!;
    expect(board.roles).toEqual({ [ME]: 'admin' });
    expect(board.memberIds).toEqual([ME]);
    expect(state().prefs.recentBoardIds[0]).toBe(fx.boardId);
    expect(titles(selectBoardLists(state(), fx.boardId))).toEqual(['À faire', 'En cours', 'Terminé']);
  });

  it('ignore un titre vide', () => {
    expect(actions.createBoard({ title: '   ' })).toBeNull();
    expect(actions.createList(fx.boardId, '')).toBeNull();
  });

  it('crée un tableau depuis un modèle', () => {
    const id = actions.createBoard({ title: 'Correctifs', templateId: 'bugs' })!;
    expect(selectBoardLists(state(), id).length).toBeGreaterThan(1);
  });

  it('réordonne, archive, restaure et copie une liste', () => {
    actions.moveList(fx.done, { index: 0 });
    expect(titles(selectBoardLists(state(), fx.boardId))).toEqual(['Terminé', 'À faire', 'En cours']);
    actions.createCard({ listId: fx.todo, title: 'Tâche' });
    const copy = actions.copyList(fx.todo)!;
    expect(cardsIn(copy)).toEqual(['Tâche']);
    expect(titles(selectBoardLists(state(), fx.boardId))).toEqual(['Terminé', 'À faire', 'À faire', 'En cours']);
    actions.archiveList(fx.done);
    expect(titles(selectBoardLists(state(), fx.boardId))).not.toContain('Terminé');
    actions.restoreList(fx.done);
    expect(titles(selectBoardLists(state(), fx.boardId)).at(-1)).toBe('Terminé');
  });

  it('trie une liste et déplace toutes ses cartes', () => {
    actions.createCards(fx.todo, ['b', 'C', 'a']);
    actions.sortList(fx.todo, 'alpha');
    expect(cardsIn(fx.todo)).toEqual(['a', 'b', 'C']);
    actions.createCard({ listId: fx.doing, title: 'déjà là' });
    actions.moveAllCards(fx.todo, fx.doing);
    expect(cardsIn(fx.todo)).toEqual([]);
    expect(cardsIn(fx.doing)).toEqual(['déjà là', 'a', 'b', 'C']);
  });
});

describe('cartes : création et déplacements', () => {
  it('ajoute en bas, en haut, et en lot dans l’ordre', () => {
    actions.createCard({ listId: fx.todo, title: 'milieu' });
    actions.createCard({ listId: fx.todo, title: 'haut', position: 'top' });
    actions.createCards(fx.todo, ['bas 1', 'bas 2', '  ']);
    expect(cardsIn(fx.todo)).toEqual(['haut', 'milieu', 'bas 1', 'bas 2']);
  });

  it('déplace dans une liste et entre listes', () => {
    const [a, b, c] = actions.createCards(fx.todo, ['a', 'b', 'c'])!;
    actions.moveCard(c!, { listId: fx.todo, index: 0 });
    expect(cardsIn(fx.todo)).toEqual(['c', 'a', 'b']);
    actions.moveCard(a!, { listId: fx.todo, afterCardId: b });
    expect(cardsIn(fx.todo)).toEqual(['c', 'b', 'a']);
    actions.moveCard(b!, { listId: fx.doing });
    expect(cardsIn(fx.todo)).toEqual(['c', 'a']);
    expect(cardsIn(fx.doing)).toEqual(['b']);
    expect(state().cards[b!]?.listId).toBe(fx.doing);
  });

  it('renumérote quand l’écart entre positions est épuisé', () => {
    const [a, b] = actions.createCards(fx.todo, ['a', 'b'])!;
    for (let i = 0; i < 60; i += 1) {
      const id = actions.createCard({ listId: fx.todo, title: `n${i}`, position: 1 })!;
      expect(id).toBeTruthy();
    }
    const cards = selectListCards(state(), fx.todo);
    expect(cards[0]?.id).toBe(a);
    expect(cards.at(-1)?.id).toBe(b);
    expect(cards[1]?.title).toBe('n59');
    for (let i = 1; i < cards.length; i += 1) expect(cards[i]!.pos - cards[i - 1]!.pos).toBeGreaterThan(MIN_POSITION_GAP);
  });

  it('déplace vers un autre tableau en adaptant étiquettes et champs', () => {
    const other = actions.createBoard({ title: 'Autre' })!;
    const dest = actions.createList(other, 'Inbox')!;
    const label = actions.createLabel(fx.boardId, { name: 'Client', color: 'sky' })!;
    const field = actions.createCustomField(fx.boardId, { name: 'Points', type: 'number' })!;
    const card = actions.createCard({ listId: fx.todo, title: 'Voyageuse' })!;
    actions.toggleCardLabel(card, label);
    actions.setCardCustomField(card, field, 3);
    actions.moveCard(card, { listId: dest });
    const moved = state().cards[card]!;
    expect(moved.boardId).toBe(other);
    const newLabel = state().boards[other]!.labels.find((l) => l.name === 'Client');
    expect(newLabel).toBeDefined();
    expect(moved.labelIds).toEqual([newLabel!.id]);
    expect(moved.customFieldValues).toEqual({});
  });

  it('archive avec annulation par toast, puis supprime', () => {
    const id = actions.createCard({ listId: fx.todo, title: 'x' })!;
    actions.archiveCard(id);
    expect(cardsIn(fx.todo)).toEqual([]);
    const undo = toastStore.getState().items.at(-1)?.action;
    expect(undo?.label).toBe('Annuler');
    undo!.onClick();
    expect(cardsIn(fx.todo)).toEqual(['x']);
    actions.deleteCard(id);
    expect(state().cards[id]).toBeUndefined();
  });

  it('copie une carte avec des ids neufs et le choix de ce qui est conservé', () => {
    const id = actions.createCard({ listId: fx.todo, title: 'Source' })!;
    const cl = actions.addChecklist(id, 'Étapes')!;
    actions.addCheckItem(id, cl, 'un');
    actions.addComment(id, 'bonjour');
    actions.setCardDates(id, { due: '2026-12-20T10:00:00.000Z' });
    const copy = actions.copyCard(id, { listId: fx.doing, title: 'Copie', keep: { comments: false, dates: false } })!;
    const c = state().cards[copy]!;
    const s = state().cards[id]!;
    expect(c.title).toBe('Copie');
    expect(c.listId).toBe(fx.doing);
    expect(c.checklists[0]?.items[0]?.text).toBe('un');
    expect(c.checklists[0]?.id).not.toBe(s.checklists[0]?.id);
    expect(c.comments).toEqual([]);
    expect(c.due).toBeUndefined();
    expect(s.comments).toHaveLength(1);
  });

  it('crée une carte depuis un modèle et convertit un item en carte', () => {
    const tpl = actions.createCard({ listId: fx.todo, title: 'Modèle' })!;
    actions.setCardTemplate(tpl, true);
    const fromTpl = actions.createCardFromTemplate(tpl, { listId: fx.doing })!;
    expect(state().cards[fromTpl]?.isTemplate).toBe(false);
    const cl = actions.addChecklist(tpl, 'L')!;
    const item = actions.addCheckItem(tpl, cl, 'Devenir carte')!;
    const created = actions.convertCheckItemToCard(tpl, item)!;
    expect(cardsIn(fx.todo)).toEqual(['Modèle', 'Devenir carte']);
    expect(state().cards[tpl]?.checklists[0]?.items).toEqual([]);
    expect(created).toBeTruthy();
  });

  it('journalise l’activité', () => {
    const id = actions.createCard({ listId: fx.todo, title: 'x' })!;
    actions.moveCard(id, { listId: fx.done });
    const types = Object.values(state().activity).map((a) => a.type);
    expect(types).toContain('card.create');
    expect(types).toContain('card.move');
  });
});

describe('boîte de réception et préférences', () => {
  it('transforme une note en carte', () => {
    const note = actions.addInboxItem({ title: 'Idée' })!;
    const card = actions.moveInboxItemToList(note, fx.todo)!;
    expect(state().cards[card]?.title).toBe('Idée');
    expect(state().prefs.inbox.items).toEqual([]);
  });

  it('gère favoris, vue et thème', () => {
    actions.toggleStar(fx.boardId);
    actions.setBoardView(fx.boardId, 'table');
    actions.setTheme('dark');
    expect(state().prefs.starredBoardIds).toEqual([fx.boardId]);
    expect(state().prefs.boardViews[fx.boardId]).toBe('table');
    expect(state().prefs.theme).toBe('dark');
  });
});
