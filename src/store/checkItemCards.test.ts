import { beforeEach, describe, expect, it } from 'vitest';
import { actions } from './actions';
import { checklistProgress } from './selectorsExtra';
import { remapBundle } from '@/lib/bundle';
import { cardLinkOnly, textAroundCardLink } from '@/lib/links';
import { normalizeCard } from '@/lib/normalize';
import { BOB, ME, boardWithLists, resetAs, state, switchUser, type Fixture } from '@/test/setup';
import type { ID } from '@/types';

let fx: Fixture;
let master: ID;
let micro: ID;
let checklist: ID;

const items = (cardId: ID) => state().cards[cardId]?.checklists[0]?.items ?? [];

beforeEach(() => {
  resetAs(ME);
  fx = boardWithLists();
  master = actions.createCard({ listId: fx.todo, title: 'Master' })!;
  micro = actions.createCard({ listId: fx.doing, title: 'Micro' })!;
  checklist = actions.addChecklist(master, 'Cartes')!;
});

describe('liens de carte dans un texte', () => {
  it('reconnaît un texte qui n’est qu’un lien de carte', () => {
    expect(cardLinkOnly('#c-abcdefABCDEF')).toBe('abcdefABCDEF');
    expect(cardLinkOnly('  https://claude.ai/x/y?z=1#c-abcdefABCDEF ')).toBe('abcdefABCDEF');
    expect(cardLinkOnly('voir #c-abcdefABCDEF')).toBeNull();
    expect(cardLinkOnly('#b-abcdefABCDEF')).toBeNull();
    expect(cardLinkOnly('https://trello.com/c/RqpUUdOy')).toBeNull();
    expect(cardLinkOnly('javascript:x#c-abcdefABCDEF')).toBeNull();
  });

  it('isole le texte autour du lien', () => {
    expect(textAroundCardLink('#c-abcdefABCDEF', 'abcdefABCDEF')).toBe('');
    expect(textAroundCardLink('Front : #c-abcdefABCDEF (lot 2)', 'abcdefABCDEF')).toBe('Front : (lot 2)');
  });
});

describe('normalisation des éléments-cartes', () => {
  const raw = (item: Record<string, unknown>) => ({
    id: 'cardAAAAAAAA',
    boardId: 'boardBBBBBBB',
    listId: 'listCCCCCCCC',
    checklists: [{ id: 'clDDDDDDDDDD', title: 'Cartes', items: [{ id: 'itEEEEEEEEEE', done: false, ...item }] }],
  });
  const item = (r: unknown) => normalizeCard(r)?.checklists[0]?.items[0];

  it('dérive cardId (en mémoire) d’un texte qui n’est qu’un lien', () => {
    expect(item(raw({ text: '#c-microMMMMMMM' }))?.cardId).toBe('microMMMMMMM');
    expect(item(raw({ text: 'https://claude.ai/public/artifacts/x#c-microMMMMMMM' }))?.cardId).toBe('microMMMMMMM');
    expect(item(raw({ text: 'Une tâche' }))?.cardId).toBeUndefined();
    expect(item(raw({ text: 'https://trello.com/c/RqpUUdOy' }))?.cardId).toBeUndefined();
  });

  it('garde un cardId enregistré (texte autour du lien) et rejette un id invalide', () => {
    expect(item(raw({ text: 'Lot : #c-microMMMMMMM', cardId: 'microMMMMMMM' }))?.cardId).toBe('microMMMMMMM');
    expect(item(raw({ text: 'Lot', cardId: '../x' }))?.cardId).toBeUndefined();
  });

  it('un document migré est identique à sa forme normalisée', () => {
    const doc = normalizeCard(raw({ text: '#c-microMMMMMMM', cardId: 'microMMMMMMM' }));
    expect(normalizeCard(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
  });
});

describe('éléments-cartes dans le store', () => {
  it('coller un lien de carte crée un élément-carte et le lien bidirectionnel', () => {
    actions.addCheckItem(master, checklist, `https://exemple.fr/app/#c-${micro}`);
    expect(items(master)[0]).toMatchObject({ cardId: micro, done: false });
    expect(state().cards[master]?.linkedCardIds).toEqual([micro]);
    expect(state().cards[micro]?.linkedCardIds).toEqual([master]);
  });

  it('« Lier une carte » ajoute un élément-carte ; refuse la carte elle-même', () => {
    expect(actions.addCardCheckItem(master, checklist, micro)).toBeTruthy();
    expect(items(master)[0]).toMatchObject({ text: `#c-${micro}`, cardId: micro });
    expect(state().cards[micro]?.linkedCardIds).toEqual([master]);
    expect(actions.addCardCheckItem(master, checklist, master)).toBeNull();
    expect(items(master)).toHaveLength(1);
  });

  it('carte d’un tableau privé non visible : pas de lien, pas d’ajout par le sélecteur', () => {
    switchUser(BOB);
    const secretBoard = actions.createBoard({ title: 'Secret', visibility: 'private' })!;
    const secretList = actions.createList(secretBoard, 'Liste')!;
    const secret = actions.createCard({ listId: secretList, title: 'Confidentiel' })!;
    switchUser(ME);
    expect(actions.addCardCheckItem(master, checklist, secret)).toBeNull();
    actions.addCheckItem(master, checklist, `#c-${secret}`);
    expect(items(master)[0]?.cardId).toBe(secret);
    expect(state().cards[master]?.linkedCardIds).toEqual([]);
    expect(state().cards[secret]?.linkedCardIds).toEqual([]);
  });

  it('l’élément-carte se coche indépendamment ; la progression le compte', () => {
    actions.addCardCheckItem(master, checklist, micro);
    actions.addCheckItem(master, checklist, 'Relire');
    actions.updateCheckItem(master, items(master)[0]!.id, { done: true });
    expect(state().cards[micro]?.dueComplete).toBe(false);
    expect(checklistProgress(state().cards[master]!)).toEqual({ done: 1, total: 2, percent: 50 });
    const entry = Object.values(state().activity).find((a) => a.type === 'card.checkitem.done');
    expect(entry?.data.item).toBe('Micro');
  });

  it('modifier le texte : garde le lien s’il reste, sinon l’élément redevient du texte', () => {
    actions.addCardCheckItem(master, checklist, micro);
    const id = items(master)[0]!.id;
    actions.updateCheckItem(master, id, { text: `Front : #c-${micro}` });
    expect(items(master)[0]?.cardId).toBe(micro);
    actions.updateCheckItem(master, id, { text: 'Plus de lien' });
    expect(items(master)[0]?.cardId).toBeUndefined();
  });

  it('un observateur ne peut ni ajouter ni cocher', () => {
    actions.addCardCheckItem(master, checklist, micro);
    actions.setMemberRole(fx.boardId, BOB, 'observer');
    switchUser(BOB);
    expect(actions.addCardCheckItem(master, checklist, micro)).toBeFalsy();
    actions.updateCheckItem(master, items(master)[0]!.id, { done: true });
    expect(items(master)[0]?.done).toBe(false);
    expect(items(master)).toHaveLength(1);
  });

  it('copier le tableau : l’élément-carte suit la nouvelle carte', () => {
    actions.addCardCheckItem(master, checklist, micro);
    const s = state();
    const bundle = {
      board: s.boards[fx.boardId]!,
      lists: Object.values(s.lists).filter((l) => l.boardId === fx.boardId),
      cards: Object.values(s.cards).filter((c) => c.boardId === fx.boardId),
      files: [],
    };
    const copy = remapBundle(bundle, { ownerId: ME });
    const newMaster = copy.cards.find((c) => c.title === 'Master')!;
    const newMicro = copy.cards.find((c) => c.title === 'Micro')!;
    expect(newMaster.checklists[0]?.items[0]).toMatchObject({ cardId: newMicro.id, text: `#c-${newMicro.id}` });
  });
});
