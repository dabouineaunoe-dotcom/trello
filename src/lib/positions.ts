/**
 * Positions flottantes (SPEC §4) : insérer entre deux voisins = moyenne ; quand l'écart devient
 * trop petit on renumérote toute la fratrie.
 */

/** Pas entre deux positions lors d'un ajout en bout ou d'une renumérotation. */
export const POSITION_STEP = 65536;
/** En dessous de cet écart entre voisins, il faut renuméroter. */
export const MIN_POSITION_GAP = 1e-6;

export interface Positioned {
  pos: number;
}

/** Tri stable par position croissante (ne modifie pas l'entrée). */
export function sortByPos<T extends Positioned>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.pos - b.pos);
}

/**
 * Position entre deux voisins. `before`/`after` absents = bord de la liste.
 * - aucun voisin : `POSITION_STEP`
 * - en tête : moitié de la première position
 * - en queue : dernière position + `POSITION_STEP`
 */
export function positionBetween(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return POSITION_STEP;
  if (before === undefined) return (after as number) / 2;
  if (after === undefined) return before + POSITION_STEP;
  return (before + after) / 2;
}

/**
 * Position pour insérer à l'index `index` parmi `sorted` (positions croissantes de la fratrie,
 * **sans** l'élément déplacé). L'index est borné à `[0, sorted.length]`.
 */
export function positionAtIndex(sorted: readonly number[], index: number): number {
  const i = Math.max(0, Math.min(index, sorted.length));
  return positionBetween(sorted[i - 1], sorted[i]);
}

/** Vrai si la position `pos`, insérée à `index` dans `sorted`, est trop proche d'un voisin. */
export function needsRebalance(sorted: readonly number[], index: number, pos: number): boolean {
  const i = Math.max(0, Math.min(index, sorted.length));
  const before = sorted[i - 1];
  const after = sorted[i];
  if (!Number.isFinite(pos)) return true;
  if (before !== undefined && pos - before < MIN_POSITION_GAP) return true;
  if (after !== undefined && after - pos < MIN_POSITION_GAP) return true;
  return before === undefined && after !== undefined && pos < MIN_POSITION_GAP;
}

/** Positions régulières pour `count` éléments : `STEP, 2·STEP, …`. */
export function rebalancedPositions(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 1) * POSITION_STEP);
}

export interface Placement {
  /** Position à donner à l'élément inséré. */
  pos: number;
  /** Si défini : nouvelles positions de la fratrie existante (même ordre que `sorted`). */
  rebalanced?: number[];
}

/**
 * Calcule la position d'insertion à `index` ; si l'écart est épuisé, renvoie aussi une
 * renumérotation complète de la fratrie.
 */
export function placeAt(sorted: readonly number[], index: number): Placement {
  const i = Math.max(0, Math.min(index, sorted.length));
  const pos = positionAtIndex(sorted, i);
  if (!needsRebalance(sorted, i, pos)) return { pos };
  const all = rebalancedPositions(sorted.length + 1);
  const inserted = all[i] as number;
  all.splice(i, 1);
  return { pos: inserted, rebalanced: all };
}
