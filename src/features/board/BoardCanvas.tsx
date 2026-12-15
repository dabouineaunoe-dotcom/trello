import { DndContext, DragOverlay, MeasuringStrategy, defaultDropAnimationSideEffects, type DropAnimation } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { useMemo } from 'react';
import styles from './BoardCanvas.module.css';
import { CardTile } from './card/CardTile';
import { groupColumns, fromListDndId, isListDndId, listDndId } from './dnd/dndLogic';
import { useBoardDnd } from './dnd/useBoardDnd';
import { AddList } from './list/AddList';
import { ListColumn } from './list/ListColumn';
import { ListPreview } from './list/ListPreview';
import { usePerms } from './usePerms';
import { useBoardCards, useBoardLists } from '@/store';
import type { Board, Card, ID } from '@/types';
import { EmptyState, cx } from '@/ui';

const dropAnimation: DropAnimation = {
  duration: 180,
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.4' } } }),
};

/** Zone des listes : défilement horizontal, glisser-déposer des listes et des cartes. */
export function BoardCanvas({ board }: { board: Board }) {
  const perms = usePerms(board.id);
  const lists = useBoardLists(board.id);
  const cards = useBoardCards(board.id);
  const allCards = useBoardCards(board.id, false);

  const listIds = useMemo(() => lists.map((l) => l.id), [lists]);
  const columns = useMemo(() => groupColumns(listIds, cards), [listIds, cards]);
  const cardsById = useMemo(() => new Map<ID, Card>(allCards.map((c) => [c.id, c])), [allCards]);
  const totals = useMemo(() => {
    const out = new Map<ID, number>();
    for (const c of allCards) out.set(c.listId, (out.get(c.listId) ?? 0) + 1);
    return out;
  }, [allCards]);

  const dnd = useBoardDnd(lists, columns, cardsById);
  const activeCard = dnd.activeId && !isListDndId(dnd.activeId) ? cardsById.get(dnd.activeId) : undefined;
  const activeList = dnd.activeId && isListDndId(dnd.activeId) ? lists.find((l) => l.id === fromListDndId(dnd.activeId ?? '')) : undefined;

  return (
    <DndContext {...dnd.context} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }} autoScroll={{ threshold: { x: 0.12, y: 0.18 }, acceleration: 12 }}>
      <div className={cx(styles.canvas, dnd.activeId && styles.dragging)} role="region" aria-label={`Listes du tableau ${board.title}`}>
        <SortableContext items={listIds.map(listDndId)} strategy={horizontalListSortingStrategy}>
          {lists.map((list) => (
            <ListColumn
              key={list.id}
              list={list}
              board={board}
              cards={(dnd.shown[list.id] ?? []).map((id) => cardsById.get(id)).filter((c): c is Card => c !== undefined)}
              total={totals.get(list.id) ?? 0}
              canEditBoard={perms.editBoard}
              canEditCards={perms.editCards}
              dropTarget={dnd.overListId === list.id}
            />
          ))}
        </SortableContext>
        {perms.editBoard ? <AddList boardId={board.id} empty={lists.length === 0} /> : null}
        {!perms.editBoard && lists.length === 0 ? (
          <EmptyState tone="glass" compact title="Ce tableau n’a pas encore de liste" description="Ses membres n’ont rien ajouté pour l’instant." className={styles.empty} />
        ) : null}
        <div className={styles.endSpacer} aria-hidden />
      </div>
      {/* zIndex = --z-drag (DESIGN § 2) */}
      <DragOverlay dropAnimation={dropAnimation} zIndex={400}>
        {activeCard ? <CardTile card={activeCard} board={board} canEdit={perms.editCards} mode="overlay" /> : null}
        {activeList ? <ListPreview list={activeList} board={board} cards={(dnd.shown[activeList.id] ?? []).map((id) => cardsById.get(id)).filter((c): c is Card => c !== undefined)} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
