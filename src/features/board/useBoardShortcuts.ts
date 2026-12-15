import { useEffect } from 'react';
import { boardUi, useBoardUi } from './boardUi';
import { shortcutFor } from './shortcuts';
import { actions, can, useStore } from '@/store';
import type { BoardViewKind, ID } from '@/types';
import { openLayerCount } from '@/ui';

/** Carte visée : la carte survolée (ou focalisée) si elle est encore sur ce tableau. */
function targetCard(boardId: ID): ID | null {
  const id = useBoardUi.getState().hoveredCardId;
  const card = id ? useStore.getState().cards[id] : undefined;
  return card && card.boardId === boardId && !card.archived ? card.id : null;
}

/** Raccourcis clavier de la vue tableau : n, f, c, e, l, d, m, Échap. */
export function useBoardShortcuts(boardId: ID, view: BoardViewKind, closed: boolean): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const shortcut = shortcutFor(event, openLayerCount());
      if (!shortcut) return;
      const editable = !closed && can(boardId, 'card.edit');
      if (shortcut.kind === 'filter') {
        event.preventDefault();
        boardUi.setFilterOpen(true);
        return;
      }
      if (shortcut.kind === 'escape') {
        if (useBoardUi.getState().composer) boardUi.closeComposer();
        return;
      }
      if (view !== 'board' || !editable) return;
      const cardId = targetCard(boardId);
      if (shortcut.kind === 'newCard') {
        const listId = cardId ? useStore.getState().cards[cardId]?.listId : document.querySelector<HTMLElement>('[data-list-id]')?.dataset.listId;
        if (!listId) return;
        event.preventDefault();
        // Sur une carte survolée : le formulaire s'ouvre juste sous elle.
        boardUi.openComposer(listId, 'bottom', cardId ?? undefined);
        return;
      }
      if (!cardId) return;
      event.preventDefault();
      if (shortcut.kind === 'archive') {
        actions.archiveCard(cardId);
        boardUi.hover(null);
      } else boardUi.openQuickEdit(cardId, shortcut.screen);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [boardId, view, closed]);
}
