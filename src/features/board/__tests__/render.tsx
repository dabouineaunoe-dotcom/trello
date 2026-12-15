import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom n'implémente pas le défilement.
if (!('scrollIntoView' in Element.prototype)) Object.assign(Element.prototype, { scrollIntoView: () => undefined });

/** Rendu minimal pour les tests de composants (sans bibliothèque de test). */
export async function render(element: ReactElement): Promise<{ container: HTMLElement; root: Root; unmount: () => void }> {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(element);
    await Promise.resolve();
  });
  return {
    container,
    root,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

/** Exécute une mise à jour (clic, action du store) et laisse React rendre. */
export async function update(fn: () => void): Promise<void> {
  await act(async () => {
    fn();
    await Promise.resolve();
  });
}

/** Laisse les composants `React.lazy` se charger (dans `act`, sans avertissement) jusqu'à `done()`. */
export async function settle(done: () => boolean = () => false, timeoutMs = 3000): Promise<void> {
  const end = Date.now() + timeoutMs;
  do {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  } while (!done() && Date.now() < end);
}

export function byText(root: ParentNode, selector: string, text: string | RegExp): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).find((el) => (typeof text === 'string' ? el.textContent?.trim() === text : text.test(el.textContent ?? '')));
}

/** Saisit une valeur dans un champ contrôlé par React. */
export function typeInto(el: HTMLTextAreaElement | HTMLInputElement, value: string): void {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
