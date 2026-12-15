/** Outils de mémoïsation des sélecteurs (références stables pour `useStore`). */
import type { AppState } from './state';

export const EMPTY: readonly never[] = Object.freeze([]);

export function sameItems<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Mémoïse `compute(...deps)` sur l'identité des dépendances (une entrée). */
export function memo<D extends unknown[], R>(compute: (...deps: D) => R): (...deps: D) => R {
  let last: { deps: D; value: R } | null = null;
  return (...deps) => {
    if (last && sameItems(last.deps, deps)) return last.value;
    const value = compute(...deps);
    last = { deps, value };
    return value;
  };
}

/**
 * Sélecteur à clé : une entrée de cache par `key`. Si le nouveau résultat contient les mêmes
 * éléments que le précédent, l'ancien tableau est renvoyé (pas de rendu inutile).
 */
export function keyed<D extends unknown[], T>(
  deps: (s: AppState, key: string) => D,
  compute: (s: AppState, key: string) => readonly T[],
): (s: AppState, key: string) => readonly T[] {
  const cache = new Map<string, { deps: D; value: readonly T[] }>();
  return (s, key) => {
    const d = deps(s, key);
    const hit = cache.get(key);
    if (hit && sameItems(hit.deps, d)) return hit.value;
    const computed = compute(s, key);
    const value = hit && sameItems(hit.value, computed) ? hit.value : computed.length === 0 ? (EMPTY as readonly T[]) : computed;
    cache.set(key, { deps: d, value });
    return value;
  };
}
