import { describe, expect, it } from 'vitest';
import { MIN_POSITION_GAP, POSITION_STEP, needsRebalance, placeAt, positionAtIndex, positionBetween, rebalancedPositions, sortByPos } from './positions';

describe('positions', () => {
  it('place le premier élément au pas', () => {
    expect(positionBetween(undefined, undefined)).toBe(POSITION_STEP);
  });

  it('insère au milieu par moyenne, en tête par moitié, en queue par pas', () => {
    expect(positionBetween(100, 200)).toBe(150);
    expect(positionBetween(undefined, 100)).toBe(50);
    expect(positionBetween(100, undefined)).toBe(100 + POSITION_STEP);
  });

  it('calcule la position à un index et borne l’index', () => {
    const sorted = [10, 20, 30];
    expect(positionAtIndex(sorted, 0)).toBe(5);
    expect(positionAtIndex(sorted, 1)).toBe(15);
    expect(positionAtIndex(sorted, 3)).toBe(30 + POSITION_STEP);
    expect(positionAtIndex(sorted, 99)).toBe(30 + POSITION_STEP);
    expect(positionAtIndex(sorted, -5)).toBe(5);
  });

  it('détecte un écart épuisé et renumérote toute la fratrie', () => {
    const sorted = [1, 1 + MIN_POSITION_GAP / 2];
    const pos = positionAtIndex(sorted, 1);
    expect(needsRebalance(sorted, 1, pos)).toBe(true);
    const placement = placeAt(sorted, 1);
    expect(placement.rebalanced).toEqual([POSITION_STEP, 3 * POSITION_STEP]);
    expect(placement.pos).toBe(2 * POSITION_STEP);
  });

  it('ne renumérote pas quand l’écart est suffisant', () => {
    expect(placeAt([POSITION_STEP, 2 * POSITION_STEP], 1)).toEqual({ pos: 1.5 * POSITION_STEP });
  });

  it('reste ordonné après de nombreuses insertions au même endroit', () => {
    let items = [{ id: 'a', pos: POSITION_STEP }, { id: 'z', pos: 2 * POSITION_STEP }];
    for (let i = 0; i < 80; i += 1) {
      const sorted = sortByPos(items);
      const { pos, rebalanced } = placeAt(sorted.map((x) => x.pos), 1);
      if (rebalanced) items = sorted.map((x, j) => ({ ...x, pos: rebalanced[j] as number }));
      items.push({ id: `n${i}`, pos });
    }
    const sorted = sortByPos(items);
    expect(sorted[0]?.id).toBe('a');
    expect(sorted.at(-1)?.id).toBe('z');
    expect(sorted[1]?.id).toBe('n79');
    for (let i = 1; i < sorted.length; i += 1) expect((sorted[i]?.pos ?? 0) > (sorted[i - 1]?.pos ?? 0)).toBe(true);
  });

  it('fournit des positions régulières', () => {
    expect(rebalancedPositions(3)).toEqual([POSITION_STEP, 2 * POSITION_STEP, 3 * POSITION_STEP]);
  });
});
