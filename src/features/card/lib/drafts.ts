import { useCallback, useSyncExternalStore } from 'react';

/**
 * Brouillons non enregistrés (description, commentaires) : conservés pendant la session, même
 * si la fenêtre de carte est fermée puis rouverte. Clé : `<cardId>:<champ>`.
 */
const drafts = new Map<string, string>();
const listeners = new Set<() => void>();

export function getDraft(key: string): string | undefined {
  return drafts.get(key);
}

export function setDraft(key: string, value: string | undefined): void {
  if (value === undefined) {
    if (!drafts.delete(key)) return;
  } else if (drafts.get(key) === value) return;
  else drafts.set(key, value);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Brouillon réactif : `[valeur | undefined, définir (undefined = effacer)]`. */
export function useDraft(key: string): [string | undefined, (value: string | undefined) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => drafts.get(key),
    () => drafts.get(key),
  );
  const update = useCallback((next: string | undefined) => setDraft(key, next), [key]);
  return [value, update];
}
