import {
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useMemo, useRef, useState } from 'react';
import { frenchAnnouncements, screenReaderInstructions } from './announcements';
import { boardCollision } from './collision';
import { boardKeyboardCoordinates } from './keyboard';
import { dropTarget, findColumn, fromListDndId, isListDndId, isSameSpot, listDropIndex, moveInColumns, type Columns } from './dndLogic';
import { boardUi } from '../boardUi';
import { actions } from '@/store';
import type { Card, ID, List } from '@/types';

/**
 * Glisser-déposer du tableau : cartes dans et entre les listes, listes entre elles. Souris
 * (5 px), tactile (appui long 250 ms ; relâché sans bouger = édition rapide), clavier (Espace).
 * Pendant le glisser, l'ordre affiché vient d'un état local ; au dépôt, une seule action du store.
 */
export function useBoardDnd(lists: readonly List[], columns: Columns, cardsById: ReadonlyMap<ID, Card>) {
  const [dragColumns, setDragColumns] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const shown = dragColumns ?? columns;
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const startColumns = useRef<Columns>(columns);
  const touchStart = useRef(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: boardKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );
  const collisionDetection = useMemo(() => boardCollision(() => shownRef.current), []);

  const listIds = lists.map((l) => l.id);
  const describe = (id: string | number): string => {
    if (isListDndId(id)) return `la liste « ${lists.find((l) => l.id === fromListDndId(id))?.title ?? ''} »`;
    return `la carte « ${cardsById.get(String(id))?.title ?? ''} »`;
  };
  const locate = (id: string | number, overId?: string | number): string => {
    if (isListDndId(id)) {
      const at = overId !== undefined && isListDndId(overId) ? fromListDndId(overId) : fromListDndId(id);
      return `en position ${listIds.indexOf(at) + 1} sur ${listIds.length}`;
    }
    const cols = shownRef.current;
    const listId = findColumn(cols, id);
    const order = listId ? (cols[listId] ?? []) : [];
    // Dans une même liste, l'ordre affiché ne change qu'au dépôt : la place visée est celle de la carte survolée.
    const sameList = overId !== undefined && !isListDndId(overId) && order.includes(String(overId));
    const index = sameList ? order.indexOf(String(overId)) : order.indexOf(String(id));
    const title = lists.find((l) => l.id === listId)?.title ?? '';
    return `en position ${index + 1} sur ${order.length} dans la liste « ${title} »`;
  };

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    startColumns.current = columns;
    touchStart.current = typeof TouchEvent !== 'undefined' && activatorEvent instanceof TouchEvent;
    setActiveId(String(active.id));
    setDragColumns(columns);
    boardUi.closeQuickEdit();
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || isListDndId(active.id)) return;
    const cols = shownRef.current;
    const from = findColumn(cols, active.id);
    const to = findColumn(cols, over.id);
    if (!from || !to || from === to) return;
    const target = cols[to] ?? [];
    let index = target.length;
    if (!isListDndId(over.id)) {
      const overIndex = target.indexOf(String(over.id));
      const translated = active.rect.current.translated;
      const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
      index = overIndex + (below ? 1 : 0);
    }
    setDragColumns(moveInColumns(cols, String(active.id), to, index));
  };

  const finish = () => {
    setActiveId(null);
    setDragColumns(null);
    boardUi.markDragEnd();
  };

  const onDragEnd = ({ active, over, delta }: DragEndEvent) => {
    const id = String(active.id);
    if (isListDndId(id)) {
      if (over && isListDndId(over.id) && over.id !== active.id) {
        actions.moveList(fromListDndId(id), { index: listDropIndex(listIds, fromListDndId(id), fromListDndId(over.id)) });
      }
      return finish();
    }
    // Appui long relâché sans bouger : édition rapide (SPEC §5.2).
    if (touchStart.current && Math.abs(delta.x) < 8 && Math.abs(delta.y) < 8) {
      finish();
      return boardUi.openQuickEdit(id);
    }
    let cols = shownRef.current;
    const listId = findColumn(cols, id);
    if (over && listId && !isListDndId(over.id) && findColumn(cols, over.id) === listId) {
      const order = cols[listId] ?? [];
      cols = { ...cols, [listId]: arrayMove(order, order.indexOf(id), order.indexOf(String(over.id))) };
    }
    const target = over ? dropTarget(cols, id) : null;
    if (target && !isSameSpot(startColumns.current, cols, id)) actions.moveCard(id, target);
    finish();
  };

  return {
    shown,
    activeId,
    overListId: activeId && !isListDndId(activeId) ? findColumn(shown, activeId) : undefined,
    context: {
      sensors,
      collisionDetection,
      onDragStart,
      onDragOver,
      onDragEnd,
      onDragCancel: finish,
      accessibility: { announcements: frenchAnnouncements(describe, locate), screenReaderInstructions },
    },
  };
}
