import type { DragEvent } from 'react';
import { cardHash, parseFlowboardLink } from '@/lib/links';

/**
 * Glisser natif d'une carte vers le Planner. La donnée est le lien `#c-<id>` : une carte du
 * tableau rendue comme lien `<a href="#c-…">` est donc acceptée telle quelle.
 */
export function setCardDragData(event: DragEvent, cardId: string): void {
  event.dataTransfer.setData('text/plain', cardHash(cardId));
  event.dataTransfer.effectAllowed = 'copyLink';
}

/** Id de carte d'un dépôt natif, ou `null`. */
export function draggedCardId(event: DragEvent): string | null {
  const data = event.dataTransfer.getData('text/uri-list') || event.dataTransfer.getData('text/plain');
  const link = parseFlowboardLink(data);
  return link?.kind === 'card' ? link.id : null;
}
