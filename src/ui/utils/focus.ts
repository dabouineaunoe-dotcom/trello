const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Éléments focalisables visibles d'un conteneur, dans l'ordre du DOM. */
export function getFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0 && !el.hasAttribute('inert'),
  );
}

/** Focalise `[data-autofocus]`, sinon le premier élément focalisable, sinon le conteneur. */
export function focusFirst(root: HTMLElement): void {
  const preferred = root.querySelector<HTMLElement>('[data-autofocus]');
  const target = preferred ?? getFocusable(root)[0] ?? root;
  target.focus({ preventScroll: true });
}

/** Garde la tabulation dans `root` (à appeler depuis un `onKeyDown`). */
export function trapTab(event: { key: string; shiftKey: boolean; preventDefault: () => void }, root: HTMLElement): void {
  if (event.key !== 'Tab') return;
  const items = getFocusable(root);
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) {
    event.preventDefault();
    root.focus();
    return;
  }
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === root)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  } else if (active instanceof Node && !root.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}

/** Rend le focus à un élément s'il est encore dans la page. */
export function restoreFocus(el: Element | null): void {
  if (el instanceof HTMLElement && el.isConnected) el.focus({ preventScroll: true });
}
