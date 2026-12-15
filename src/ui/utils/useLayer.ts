import { useEffect, useRef, type RefObject } from 'react';

/**
 * Pile des calques ouverts (modales, popovers, menus). Seul le calque du dessus réagit à Échap ;
 * un clic extérieur ferme un calque s'il ne tombe ni dans ce calque ni dans un calque ouvert
 * après lui (un menu ouvert depuis un popover ne ferme pas ce popover).
 */
interface Layer {
  id: number;
  el: () => HTMLElement | null;
}

const stack: Layer[] = [];
let nextId = 1;

export interface LayerOptions {
  /** Échap, quand ce calque est au sommet de la pile. */
  onEscape?: () => void;
  /** Appui en dehors du calque (et de ceux ouverts par-dessus). */
  onOutside?: (target: Node) => void;
  /** Éléments à ne pas considérer comme extérieurs (le déclencheur, typiquement). */
  ignore?: RefObject<HTMLElement>[];
}

/** Inscrit un calque tant que `open` est vrai. */
export function useLayer(open: boolean, ref: RefObject<HTMLElement>, options: LayerOptions): void {
  const latest = useRef(options);
  latest.current = options;

  useEffect(() => {
    if (!open) return undefined;
    const layer: Layer = { id: nextId++, el: () => ref.current };
    stack.push(layer);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (stack[stack.length - 1] !== layer || !latest.current.onEscape) return;
      event.preventDefault();
      event.stopPropagation();
      latest.current.onEscape();
    };

    const onPointerDown = (event: PointerEvent) => {
      const { onOutside, ignore } = latest.current;
      const target = event.target;
      if (!onOutside || !(target instanceof Node)) return;
      const index = stack.indexOf(layer);
      for (let i = index; i < stack.length; i += 1) {
        if (stack[i]?.el()?.contains(target)) return;
      }
      if (ignore?.some((r) => r.current?.contains(target))) return;
      // Les toasts restent utilisables (« Annuler ») sans fermer le calque.
      if (target instanceof Element && target.closest('[data-layer-ignore]')) return;
      onOutside(target);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown, true);
      const i = stack.indexOf(layer);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [open, ref]);
}

/** Nombre de calques ouverts (les raccourcis globaux s'abstiennent quand il est > 0). */
export function openLayerCount(): number {
  return stack.length;
}
