import { describe, expect, it } from 'vitest';
import { makeBoard } from './factories';
import { boardCan, canViewBoard, countAdmins, roleOf } from './permissions';

describe('permissions', () => {
  const board = makeBoard({ title: 'B', ownerId: 'admin1', roles: { admin1: 'admin', mem: 'member', obs: 'observer' }, visibility: 'private' });

  it('accorde selon le rôle', () => {
    expect(boardCan(board, 'admin1', 'board.admin')).toBe(true);
    expect(boardCan(board, 'mem', 'board.admin')).toBe(false);
    expect(boardCan(board, 'mem', 'card.edit')).toBe(true);
    expect(boardCan(board, 'mem', 'board.edit')).toBe(true);
    expect(boardCan(board, 'obs', 'card.edit')).toBe(false);
    expect(boardCan(board, 'obs', 'comment')).toBe(true);
    expect(boardCan(board, 'inconnu', 'comment')).toBe(false);
    expect(boardCan(board, '', 'comment')).toBe(false);
  });

  it('ne se laisse pas tromper par les propriétés héritées', () => {
    expect(roleOf(board, 'toString')).toBeUndefined();
    expect(roleOf(board, '__proto__')).toBeUndefined();
  });

  it('limite la visibilité des tableaux privés à leurs membres', () => {
    expect(canViewBoard(board, 'obs')).toBe(true);
    expect(canViewBoard(board, 'inconnu')).toBe(false);
    expect(canViewBoard({ ...board, visibility: 'workspace' }, 'inconnu')).toBe(true);
    expect(canViewBoard({ ...board, visibility: 'public' }, 'inconnu')).toBe(true);
  });

  it('compte les administrateurs', () => {
    expect(countAdmins(board)).toBe(1);
  });
});
