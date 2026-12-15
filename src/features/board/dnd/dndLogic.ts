import type { CardTarget } from '@/store';
import type { Card, ID } from '@/types';

/**
 * Logique pure du glisser-déposer du tableau. Les cartes ont pour identifiant dnd leur id ;
 * les listes `list:<id>` (les deux vivent dans le même `DndContext`).
 */
export type Columns = Record<ID, ID[]>;

const LIST_PREFIX = 'list:';

export const listDndId = (listId: ID): string => `${LIST_PREFIX}${listId}`;
export const isListDndId = (id: string | number): boolean => String(id).startsWith(LIST_PREFIX);
export const fromListDndId = (id: string | number): ID => String(id).slice(LIST_PREFIX.length);

/** Ids des cartes affichées, liste par liste (dans l'ordre des listes). */
export function groupColumns(listIds: readonly ID[], cards: readonly Pick<Card, 'id' | 'listId'>[]): Columns {
  const columns: Columns = {};
  for (const id of listIds) columns[id] = [];
  for (const card of cards) columns[card.listId]?.push(card.id);
  return columns;
}

/** Liste qui contient la carte (ou la liste visée par un id `list:`). */
export function findColumn(columns: Columns, id: string | number): ID | undefined {
  if (isListDndId(id)) {
    const listId = fromListDndId(id);
    return listId in columns ? listId : undefined;
  }
  return Object.keys(columns).find((listId) => columns[listId]?.includes(String(id)));
}

/** Déplace une carte dans les colonnes (copie) : retirée de sa liste, insérée à `index` dans `toList`. */
export function moveInColumns(columns: Columns, cardId: ID, toList: ID, index: number): Columns {
  const next: Columns = {};
  for (const [listId, ids] of Object.entries(columns)) next[listId] = ids.filter((id) => id !== cardId);
  const target = next[toList];
  if (!target) return columns;
  target.splice(Math.max(0, Math.min(index, target.length)), 0, cardId);
  return next;
}

/**
 * Cible du store pour la carte à sa place finale, exprimée par ses voisins AFFICHÉS : juste après
 * la carte précédente, sinon juste avant la suivante. Fonctionne aussi quand un filtre masque
 * des cartes (les positions se calculent alors par rapport aux cartes visibles voisines).
 */
export function dropTarget(columns: Columns, cardId: ID): CardTarget | null {
  const listId = findColumn(columns, cardId);
  const order = listId ? columns[listId] : undefined;
  if (!listId || !order) return null;
  const i = order.indexOf(cardId);
  const before = order[i - 1];
  const after = order[i + 1];
  if (before) return { listId, afterCardId: before };
  if (after) return { listId, beforeCardId: after };
  return { listId, index: 0 };
}

/** Vrai si la carte n'a changé ni de liste ni de voisins (dépôt sans effet). */
export function isSameSpot(before: Columns, after: Columns, cardId: ID): boolean {
  const a = findColumn(before, cardId);
  const b = findColumn(after, cardId);
  if (!a || a !== b) return false;
  const x = before[a] ?? [];
  const y = after[b] ?? [];
  const i = x.indexOf(cardId);
  const j = y.indexOf(cardId);
  return x[i - 1] === y[j - 1] && x[i + 1] === y[j + 1];
}

/** Index de destination d'une liste glissée (parmi les listes, elle-même exclue). */
export function listDropIndex(listIds: readonly ID[], activeId: ID, overId: ID): number {
  const from = listIds.indexOf(activeId);
  const to = listIds.indexOf(overId);
  if (from === -1 || to === -1) return Math.max(0, from);
  return to;
}
