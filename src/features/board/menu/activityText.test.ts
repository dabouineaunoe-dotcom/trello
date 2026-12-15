import { describe, expect, it } from 'vitest';
import { activityText } from './activityText';

describe('journal du tableau', () => {
  it('décrit les actions courantes', () => {
    expect(activityText({ type: 'card.move', data: { card: 'Logo', from: 'À faire', to: 'Fait' } })).toBe('a déplacé « Logo » de « À faire » vers « Fait »');
    expect(activityText({ type: 'list.create', data: { list: 'Idées' } })).toBe('a ajouté la liste « Idées »');
    expect(activityText({ type: 'board.update', data: { field: 'title', from: 'A', to: 'B' } })).toBe('a renommé le tableau en « B »');
  });

  it('a un rendu par défaut pour un type inconnu', () => {
    expect(activityText({ type: 'mystere', data: { card: 'X' } })).toBe('a modifié « X »');
    expect(activityText({ type: 'mystere', data: {} })).toBe('a modifié le tableau');
  });
});
