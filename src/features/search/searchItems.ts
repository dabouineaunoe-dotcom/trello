import type { Board, Card } from '@/types';

/** Élément de résultat de la recherche globale. */
export type SearchItem = { kind: 'board'; board: Board } | { kind: 'card'; card: Card };

export interface SearchGroup {
  title: string;
  items: SearchItem[];
}

/** Clé stable d'un résultat (sert aussi d'id d'option pour `aria-activedescendant`). */
export const itemKey = (item: SearchItem): string => (item.kind === 'board' ? `b-${item.board.id}` : `c-${item.card.id}`);
