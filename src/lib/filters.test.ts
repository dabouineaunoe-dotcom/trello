import { describe, expect, it } from 'vitest';
import { EMPTY_FILTER, makeBoard, makeCard } from './factories';
import { cardMatchesFilter, countActiveCriteria, foldText, isFilterActive } from './filters';
import type { CardFilter } from '@/types';

const board = makeBoard({ title: 'B', ownerId: 'me' });
const urgent = board.labels[0]!;
urgent.name = 'Urgent';
const now = new Date(2026, 11, 15, 12);
const card = (patch: Parameters<typeof makeCard>[0]) => makeCard(patch);
const base = { boardId: board.id, listId: 'l', pos: 1, createdBy: 'me' };
const f = (patch: Partial<CardFilter>): CardFilter => ({ ...EMPTY_FILTER, ...patch });

describe('filtres', () => {
  const a = card({ ...base, title: 'Écrire la spécification', memberIds: ['me'], labelIds: [urgent.id], due: new Date(2026, 11, 15, 18).toISOString() });
  const b = card({ ...base, title: 'Relire', description: 'la maquette', dueComplete: true });

  it('replie casse et accents', () => {
    expect(foldText('Échéance')).toBe('echeance');
  });

  it('cherche par mot-clé dans titre, description et étiquettes', () => {
    expect(cardMatchesFilter(a, f({ keyword: 'ecrire spec' }), { board, now })).toBe(true);
    expect(cardMatchesFilter(b, f({ keyword: 'maquette' }), { board, now })).toBe(true);
    expect(cardMatchesFilter(a, f({ keyword: 'urgent' }), { board, now })).toBe(true);
    expect(cardMatchesFilter(b, f({ keyword: 'urgent' }), { board, now })).toBe(false);
  });

  it('combine les familles en ET et les valeurs en OU', () => {
    expect(cardMatchesFilter(b, f({ memberIds: ['me'], noMember: true }), { board, now })).toBe(true);
    expect(cardMatchesFilter(a, f({ memberIds: ['me'], labelIds: [urgent.id], noLabel: true }), { board, now })).toBe(true);
    expect(cardMatchesFilter(a, f({ memberIds: ['me'], due: ['none'] }), { board, now })).toBe(false);
    expect(cardMatchesFilter(a, f({ due: ['overdue', 'today'] }), { board, now })).toBe(true);
    expect(cardMatchesFilter(b, f({ completion: 'complete' }), { board, now })).toBe(true);
    expect(cardMatchesFilter(a, f({ completion: 'complete' }), { board, now })).toBe(false);
  });

  it('compte les critères actifs', () => {
    expect(isFilterActive(EMPTY_FILTER)).toBe(false);
    const filter = f({ keyword: 'x', labelIds: ['a', 'b'], completion: 'incomplete' });
    expect(isFilterActive(filter)).toBe(true);
    expect(countActiveCriteria(filter)).toBe(4);
  });
});
