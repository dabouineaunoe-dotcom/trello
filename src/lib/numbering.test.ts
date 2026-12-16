import { describe, expect, it } from 'vitest';
import { makeBoard, makeCard } from './factories';
import {
  boardKeyFromTitle,
  deriveBoardKeys,
  deriveCardNumbers,
  formatCardRef,
  isDerivedNumber,
  nextCardNumber,
  parseCardRef,
  parseCardRefs,
  uniqueKey,
} from './numbering';
import type { Board, Card } from '@/types';

const card = (id: string, createdAt: string, extra: Partial<Card> = {}): Card =>
  makeCard({ id, boardId: 'b1', listId: 'l1', title: id, pos: 0, createdBy: 'me', createdAt, ...extra });

describe('préfixes de tableaux', () => {
  it('dérive un préfixe lisible du titre', () => {
    expect(boardKeyFromTitle('Suivi des correctifs')).toBe('SDC');
    expect(boardKeyFromTitle('Kanban')).toBe('KAN');
    expect(boardKeyFromTitle('Équipe produit 2027')).toBe('EP2');
    expect(boardKeyFromTitle('')).toBe('FB');
    expect(boardKeyFromTitle('42')).toBe('FB');
    expect(boardKeyFromTitle('a')).toBe('AF');
  });

  it('rend unique', () => {
    expect(uniqueKey('KAN', new Set(['KAN', 'KAN2']))).toBe('KAN3');
    expect(uniqueKey('ABCDEF', new Set(['ABCDEF']))).toBe('ABCDE2');
  });

  it('dérive sans toucher aux préfixes enregistrés, de façon déterministe', () => {
    const a: Board = { ...makeBoard({ title: 'Kanban', ownerId: 'me' }), id: 'aaaaaaaaaaaa', createdAt: '2025-01-01T00:00:00.000Z' };
    const b: Board = { ...makeBoard({ title: 'Kanban', ownerId: 'me' }), id: 'bbbbbbbbbbbb', createdAt: '2025-02-01T00:00:00.000Z' };
    const c: Board = { ...makeBoard({ title: 'Autre', ownerId: 'me' }), id: 'cccccccccccc', key: 'KAN' };
    const one = deriveBoardKeys({ [b.id]: b, [a.id]: a, [c.id]: c });
    const two = deriveBoardKeys({ [c.id]: c, [a.id]: a, [b.id]: b });
    expect(one[c.id]).toBe(c);
    expect(one[a.id]?.key).toBe('KAN2');
    expect(one[b.id]?.key).toBe('KAN3');
    expect(two[a.id]?.key).toBe('KAN2');
    // Rien à faire : même table.
    expect(deriveBoardKeys(one)).toBe(one);
  });
});

describe('numéros de cartes', () => {
  it('dérive dans l’ordre de création, en évitant les numéros enregistrés, quel que soit l’ordre d’arrivée', () => {
    const x = card('x', '2025-01-03T00:00:00.000Z');
    const y = card('y', '2025-01-01T00:00:00.000Z');
    const z = card('z', '2025-01-02T00:00:00.000Z', { number: 2 });
    const one = deriveCardNumbers({ x, y, z });
    const two = deriveCardNumbers({ z, x, y });
    expect([one.y?.number, one.x?.number, one.z?.number]).toEqual([1, 3, 2]);
    expect([two.y?.number, two.x?.number]).toEqual([1, 3]);
    expect(one.z).toBe(z);
    expect(isDerivedNumber(one.x as Card)).toBe(true);
    expect(isDerivedNumber(z)).toBe(false);
    expect(deriveCardNumbers(one)).toBe(one);
    expect(nextCardNumber(Object.values(one), 'b1')).toBe(4);
  });

  it('numérote chaque tableau séparément', () => {
    const a = card('a', '2025-01-01T00:00:00.000Z');
    const b = card('b', '2025-01-01T00:00:00.000Z', { boardId: 'b2' });
    const out = deriveCardNumbers({ a, b });
    expect(out.a?.number).toBe(1);
    expect(out.b?.number).toBe(1);
  });

  it('formate et retrouve les références', () => {
    expect(formatCardRef('K4L', 12)).toBe('K4L-12');
    expect(parseCardRef(' k4l-12 ')).toEqual({ key: 'K4L', number: 12 });
    expect(parseCardRef('K4L-0')).toBeNull();
    expect(parseCardRefs('feat/K4L-12-login fixes K4L-12, SDC-3 and xK4L-9 / UTF-8')).toEqual([
      { key: 'K4L', number: 12 },
      { key: 'SDC', number: 3 },
      { key: 'UTF', number: 8 },
    ]);
  });
});
