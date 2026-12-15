import { appUi } from '@/app/uiStore';

/**
 * Demandes de focalisation de la recherche globale (raccourcis `/` et `q`). La barre haute
 * (≥ 640 px) écoute ; sans écouteur (mobile), la demande est gardée et la modale de recherche
 * s'ouvre, puis la consomme à son montage.
 */
export type SearchMode = 'query' | 'mine';

const listeners = new Set<(mode: SearchMode) => void>();
let pending: SearchMode | null = null;

export function requestSearch(mode: SearchMode): void {
  if (listeners.size > 0) {
    for (const listener of listeners) listener(mode);
    return;
  }
  pending = mode;
  appUi.openSearch();
}

export function onSearchRequest(listener: (mode: SearchMode) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function takePendingSearch(): SearchMode | null {
  const mode = pending;
  pending = null;
  return mode;
}

/** Vrai si l'utilisateur est en train d'écrire (les raccourcis à une lettre s'abstiennent). */
export function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}
