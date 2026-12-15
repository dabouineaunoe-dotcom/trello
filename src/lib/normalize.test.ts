import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS } from './factories';
import { normalizeBoard, normalizeCard, normalizeEntity, normalizePrefs } from './normalize';

describe('assainissement des données non fiables', () => {
  it('rejette les entités sans identifiant exploitable', () => {
    expect(normalizeBoard(null)).toBeNull();
    expect(normalizeBoard({ id: '../../x' })).toBeNull();
    expect(normalizeCard({ id: 'abcdefabcdef', boardId: 'b' })).toBeNull();
    expect(normalizeEntity('lists', 'texte')).toBeNull();
  });

  it('répare un tableau abîmé et reconstruit les rôles', () => {
    const board = normalizeBoard({
      id: 'boardAAAAAAA',
      title: 42,
      background: { kind: 'gradient', value: 'url(javascript:x)' },
      memberIds: ['bob', 'bob', 'carol'],
      ownerId: 'alice',
      visibility: 'secret',
    })!;
    expect(board.title).toBe('Sans titre');
    expect(board.background).toEqual({ kind: 'gradient', value: 'aurora' });
    expect(board.visibility).toBe('workspace');
    expect(board.roles).toEqual({ bob: 'member', carol: 'member', alice: 'admin' });
    expect(board.memberIds.sort()).toEqual(['alice', 'bob', 'carol']);
  });

  it('promeut un admin quand il n’y en a plus', () => {
    const board = normalizeBoard({ id: 'boardAAAAAAA', ownerId: 'alice', roles: { alice: 'observer', bob: 'pirate' } })!;
    expect(board.roles).toEqual({ alice: 'admin', bob: 'observer' });
  });

  it('nettoie une carte', () => {
    const card = normalizeCard({
      id: 'cardAAAAAAAA',
      boardId: 'boardAAAAAAA',
      listId: 'listAAAAAAAA',
      title: 'Ok',
      due: 'demain',
      linkedCardIds: ['cardAAAAAAAA', 'cardBBBBBBBB', 'cardBBBBBBBB'],
      customFieldValues: { f1: { objet: true }, f2: 3, f3: Infinity },
      cover: { kind: 'color', value: 'fuchsia' },
      checklists: [{ id: 'clAAAAAAAAAA', items: [{ id: 'itAAAAAAAAAA', text: 'x', done: 'oui' }] }],
    })!;
    expect(card.due).toBeUndefined();
    expect(card.linkedCardIds).toEqual(['cardBBBBBBBB']);
    expect(card.customFieldValues).toEqual({ f2: 3 });
    expect(card.cover).toBeUndefined();
    expect(card.checklists[0]?.items[0]?.done).toBe(false);
    expect(card.comments).toEqual([]);
  });

  it('complète les préférences', () => {
    expect(normalizePrefs('x')).toEqual(DEFAULT_PREFS);
    const prefs = normalizePrefs({ theme: 'dark', starredBoardIds: ['a', 7], planner: { range: 'day' } });
    expect(prefs.theme).toBe('dark');
    expect(prefs.starredBoardIds).toEqual(['a']);
    expect(prefs.planner.range).toBe('day');
    expect(prefs.inbox.items).toEqual([]);
  });
});
