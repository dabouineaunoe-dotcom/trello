import { foldText } from '@/lib/filters';
import type { Board, Card, CustomFieldDef, List } from '@/types';

/** Colonne triable de la vue Table : fixe, ou `cf:<id>` pour un champ personnalisé. */
export type SortKey = 'title' | 'list' | 'labels' | 'members' | 'due' | `cf:${string}`;
export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}

type Value = string | number | null;

/** Valeur affichable d'un champ personnalisé (texte), `''` si vide. */
export function customFieldText(field: CustomFieldDef, value: Card['customFieldValues'][string] | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  if (field.type === 'checkbox') return value === true ? 'Oui' : '';
  if (field.type === 'list') return field.options?.find((o) => o.id === value)?.label ?? '';
  return String(value);
}

function sortValue(card: Card, key: SortKey, ctx: { board: Board; listIndex: Map<string, number> }): Value {
  switch (key) {
    case 'title':
      return foldText(card.title);
    case 'list':
      return ctx.listIndex.get(card.listId) ?? Number.MAX_SAFE_INTEGER;
    case 'labels': {
      const names = ctx.board.labels.filter((l) => card.labelIds.includes(l.id)).map((l) => foldText(l.name || l.color));
      return names.length ? names.sort().join(' ') : null;
    }
    case 'members':
      return card.memberIds.length || null;
    case 'due':
      return card.due ?? null;
    default: {
      const field = ctx.board.customFields.find((f) => `cf:${f.id}` === key);
      const raw = field ? card.customFieldValues[field.id] : undefined;
      if (!field || raw === null || raw === undefined || raw === '') return null;
      if (field.type === 'number') return typeof raw === 'number' ? raw : Number(raw);
      if (field.type === 'checkbox') return raw === true ? 1 : null;
      return foldText(customFieldText(field, raw));
    }
  }
}

/**
 * Trie les cartes pour la vue Table. Les valeurs vides vont toujours à la fin, quel que soit le
 * sens ; à égalité, l'ordre du tableau (liste puis position) est conservé.
 */
export function sortCards(cards: readonly Card[], sort: SortState | null, board: Board, lists: readonly List[]): Card[] {
  const listIndex = new Map(lists.map((l, i) => [l.id, i]));
  const base = [...cards];
  if (!sort) return base;
  const order = new Map(base.map((c, i) => [c.id, i]));
  const ctx = { board, listIndex };
  const values = new Map(base.map((c) => [c.id, sortValue(c, sort.key, ctx)]));
  const sign = sort.dir === 'asc' ? 1 : -1;
  return base.sort((a, b) => {
    const va = values.get(a.id) ?? null;
    const vb = values.get(b.id) ?? null;
    if (va === null || vb === null) {
      if (va === vb) return (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0);
      return va === null ? 1 : -1;
    }
    const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'fr', { numeric: true });
    return cmp !== 0 ? cmp * sign : (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0);
  });
}

/** Clic sur un en-tête : croissant → décroissant → ordre du tableau. */
export function nextSort(current: SortState | null, key: SortKey): SortState | null {
  if (current?.key !== key) return { key, dir: 'asc' };
  return current.dir === 'asc' ? { key, dir: 'desc' } : null;
}
