import { closestCenter, pointerWithin, rectIntersection, type CollisionDetection } from '@dnd-kit/core';
import { findColumn, fromListDndId, isListDndId, type Columns } from './dndLogic';

/**
 * Détection des collisions pour deux niveaux imbriqués (listes et cartes) :
 * - une liste en main ne vise que des listes (la plus proche) ;
 * - une carte en main vise d'abord la liste sous le pointeur, puis la carte la plus proche
 *   dans cette liste (liste vide ou repliée : la liste elle-même).
 */
export function boardCollision(getColumns: () => Columns): CollisionDetection {
  return (args) => {
    if (isListDndId(args.active.id)) {
      return closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => isListDndId(c.id)) });
    }
    const pointer = pointerWithin(args);
    const hits = pointer.length > 0 ? pointer : rectIntersection(args);
    const listHit = hits.find((h) => isListDndId(h.id));
    const columns = getColumns();
    const listId = listHit ? fromListDndId(listHit.id) : hits[0] ? findColumn(columns, hits[0].id) : undefined;
    if (!listId) return closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => !isListDndId(c.id)) }).slice(0, 1);
    const ids = columns[listId] ?? [];
    const inList = args.droppableContainers.filter((c) => ids.includes(String(c.id)));
    if (inList.length > 0) {
      const closest = closestCenter({ ...args, droppableContainers: inList });
      if (closest.length > 0) return closest.slice(0, 1);
    }
    return listHit ? [listHit] : hits.slice(0, 1);
  };
}
