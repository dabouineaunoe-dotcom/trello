import { useMemo, useState } from 'react';
import p from './pickers.module.css';
import { can, useBoardLists, useListCards, useOpenBoards } from '@/store';
import type { Card } from '@/types';
import { Select } from '@/ui';

export interface Destination {
  boardId: string;
  listId: string;
  /** Index parmi les cartes de la liste cible (carte déplacée exclue pour un déplacement). */
  index: number;
}

/**
 * Choix d'une destination (tableau, liste, position) pour déplacer ou copier une carte.
 * `mode: 'move'` exclut la carte elle-même du calcul des positions.
 */
export function useDestination(card: Card | undefined, mode: 'move' | 'copy') {
  const [boardId, setBoardId] = useState(card?.boardId ?? '');
  const [listChoice, setListChoice] = useState<string | null>(card?.listId ?? null);
  const [indexChoice, setIndexChoice] = useState<number | null>(null);
  const boards = useOpenBoards();
  const lists = useBoardLists(boardId);
  const listId = listChoice && lists.some((l) => l.id === listChoice) ? listChoice : (lists[0]?.id ?? '');
  const cards = useListCards(listId, false);
  const siblings = useMemo(() => (mode === 'move' ? cards.filter((c) => c.id !== card?.id) : cards), [cards, card?.id, mode]);
  const ownIndex = cards.findIndex((c) => c.id === card?.id);
  const fallback = ownIndex === -1 ? siblings.length : mode === 'move' ? ownIndex : ownIndex + 1;
  const index = Math.min(indexChoice ?? fallback, siblings.length);
  const editable = boards.filter((b) => b.id === card?.boardId || can(b.id, 'card.edit'));

  const fields = (
    <div className={p.stack}>
      <Select
        label="Tableau"
        value={boardId}
        onChange={(e) => {
          setBoardId(e.target.value);
          setListChoice(null);
          setIndexChoice(null);
        }}
        options={editable.map((b) => ({ value: b.id, label: b.id === card?.boardId ? `${b.title} (actuel)` : b.title }))}
      />
      <div className={p.twoCols}>
        <Select
          label="Liste"
          value={listId}
          disabled={lists.length === 0}
          onChange={(e) => {
            setListChoice(e.target.value);
            setIndexChoice(null);
          }}
          options={
            lists.length === 0
              ? [{ value: '', label: 'Aucune liste' }]
              : lists.map((l) => ({ value: l.id, label: l.id === card?.listId ? `${l.title} (actuelle)` : l.title }))
          }
        />
        <Select
          label="Position"
          value={String(index)}
          disabled={!listId}
          onChange={(e) => setIndexChoice(Number(e.target.value))}
          options={Array.from({ length: siblings.length + 1 }, (_, i) => ({
            value: String(i),
            label: mode === 'move' && i === ownIndex ? `${i + 1} (actuelle)` : String(i + 1),
          }))}
        />
      </div>
    </div>
  );

  const value: Destination = { boardId, listId, index };
  return { value, fields, valid: listId !== '' };
}
