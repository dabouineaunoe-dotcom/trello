import { describe, expect, it } from 'vitest';
import { dropTarget, findColumn, fromListDndId, groupColumns, isListDndId, isSameSpot, listDndId, listDropIndex, moveInColumns } from './dndLogic';

const cards = [
  { id: 'a', listId: 'L1' },
  { id: 'b', listId: 'L1' },
  { id: 'c', listId: 'L2' },
  { id: 'z', listId: 'ARCHIVED' },
];

describe('dndLogic', () => {
  it('regroupe les cartes par liste, listes vides comprises', () => {
    expect(groupColumns(['L1', 'L2', 'L3'], cards)).toEqual({ L1: ['a', 'b'], L2: ['c'], L3: [] });
  });

  it('reconnaît les identifiants de liste', () => {
    expect(isListDndId(listDndId('L1'))).toBe(true);
    expect(isListDndId('a')).toBe(false);
    expect(fromListDndId(listDndId('L9'))).toBe('L9');
  });

  it('trouve la colonne d’une carte ou d’une liste', () => {
    const cols = groupColumns(['L1', 'L2'], cards);
    expect(findColumn(cols, 'c')).toBe('L2');
    expect(findColumn(cols, listDndId('L1'))).toBe('L1');
    expect(findColumn(cols, 'nope')).toBeUndefined();
  });

  it('déplace une carte entre colonnes sans muter l’original', () => {
    const cols = groupColumns(['L1', 'L2'], cards);
    const next = moveInColumns(cols, 'a', 'L2', 0);
    expect(next).toEqual({ L1: ['b'], L2: ['a', 'c'] });
    expect(cols.L1).toEqual(['a', 'b']);
    expect(moveInColumns(cols, 'a', 'L2', 99).L2).toEqual(['c', 'a']);
  });

  it('exprime la cible par les voisins affichés', () => {
    expect(dropTarget({ L1: ['b', 'a'], L2: [] }, 'a')).toEqual({ listId: 'L1', afterCardId: 'b' });
    expect(dropTarget({ L1: ['a', 'b'] }, 'a')).toEqual({ listId: 'L1', beforeCardId: 'b' });
    expect(dropTarget({ L1: [], L2: ['a'] }, 'a')).toEqual({ listId: 'L2', index: 0 });
    expect(dropTarget({ L1: [] }, 'a')).toBeNull();
  });

  it('détecte un dépôt sans effet', () => {
    const cols = { L1: ['a', 'b'], L2: ['c'] };
    expect(isSameSpot(cols, { L1: ['a', 'b'], L2: ['c'] }, 'a')).toBe(true);
    expect(isSameSpot(cols, { L1: ['b', 'a'], L2: ['c'] }, 'a')).toBe(false);
    expect(isSameSpot(cols, { L1: ['b'], L2: ['a', 'c'] }, 'a')).toBe(false);
  });

  it('calcule l’index de dépôt d’une liste', () => {
    expect(listDropIndex(['A', 'B', 'C'], 'A', 'C')).toBe(2);
    expect(listDropIndex(['A', 'B', 'C'], 'C', 'A')).toBe(0);
  });
});
