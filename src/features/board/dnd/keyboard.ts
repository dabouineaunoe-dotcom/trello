import type { KeyboardCoordinateGetter } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';

/**
 * Déplacement au clavier sur le tableau. `sortableKeyboardCoordinates` choisit, pour ← / →, les
 * cibles dont le bord gauche dépasse celui de la carte en main ; or l'aperçu incliné du glisser
 * (DragOverlay) a une boîte englobante plus large : les cartes de SA PROPRE liste passaient le
 * test et → descendait d'un cran au lieu de changer de liste. On ne garde donc, pour ← / →, que
 * les cibles dont le centre est au moins une demi-carte plus loin (autre colonne).
 */
export const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const { collisionRect, droppableRects, droppableContainers } = args.context;
  if ((event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') || !collisionRect) return sortableKeyboardCoordinates(event, args);
  const center = collisionRect.left + collisionRect.width / 2;
  const reach = collisionRect.width / 2;
  const keep = (id: string | number): boolean => {
    const rect = droppableRects.get(id);
    if (!rect) return false;
    const c = rect.left + rect.width / 2;
    return event.code === 'ArrowRight' ? c > center + reach : c < center - reach;
  };
  const filtered = new Proxy(droppableContainers, {
    get(target, prop) {
      if (prop === 'getEnabled') return () => target.getEnabled().filter((entry) => keep(entry.id));
      const value: unknown = Reflect.get(target, prop, target);
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  });
  return sortableKeyboardCoordinates(event, { ...args, context: { ...args.context, droppableContainers: filtered } });
};
