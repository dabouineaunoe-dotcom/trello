import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { memo } from 'react';
import { CardTile } from './CardTile';
import type { Board, Card } from '@/types';

export interface SortableCardProps {
  card: Card;
  board: Board;
  canEdit: boolean;
}

/** Carte déplaçable (souris, tactile par appui long, clavier depuis le lien du titre). */
export const SortableCard = memo(function SortableCard({ card, board, canEdit }: SortableCardProps) {
  const sortable = useSortable({
    id: card.id,
    data: { type: 'card', listId: card.listId },
    disabled: !canEdit,
    attributes: { roleDescription: 'carte déplaçable' },
  });
  return (
    <CardTile
      card={card}
      board={board}
      canEdit={canEdit}
      ghost={sortable.isDragging}
      dnd={{
        setNodeRef: sortable.setNodeRef,
        setActivatorNodeRef: sortable.setActivatorNodeRef,
        listeners: sortable.listeners,
        attributes: sortable.attributes,
        style: { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition },
      }}
    />
  );
});
