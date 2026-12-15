import type { MouseEvent } from 'react';

/** Fin du dernier glisser-déposer : le clic qui suit un dépôt ne doit pas ouvrir la carte. */
let lastDragEnd = 0;

export function markDragEnd(): void {
  lastDragEnd = Date.now();
}

/** À poser en `onClickCapture` sur un lien glissable. */
export function swallowClickAfterDrag(event: MouseEvent): void {
  if (Date.now() - lastDragEnd < 300) event.preventDefault();
}
