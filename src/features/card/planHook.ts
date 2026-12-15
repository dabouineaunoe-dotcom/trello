import { useSyncExternalStore } from 'react';
import type { ID } from '@/types';

/**
 * Point d'extension « Planifier dans l'agenda » (SPEC §5.3 / §5.5).
 *
 * La fenêtre de carte affiche le bouton seulement si une fonction est enregistrée. L'équipe
 * Vues (Planner) l'enregistre une fois, au montage de son module :
 *
 * @example
 * const unregister = registerPlanInCalendar(({ cardId, anchor }) => openPlannerFor(cardId, anchor));
 */
export interface PlanInCalendarRequest {
  cardId: ID;
  /** Le bouton cliqué (pour ancrer un popover), quand il existe. */
  anchor?: HTMLElement | null;
}

export type PlanInCalendarFn = (request: PlanInCalendarRequest) => void;

let current: PlanInCalendarFn | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

/** Enregistre la fonction (remplace la précédente). Renvoie de quoi la retirer. */
export function registerPlanInCalendar(fn: PlanInCalendarFn | null): () => void {
  current = fn;
  emit();
  return () => {
    if (current === fn) {
      current = null;
      emit();
    }
  };
}

/** La fonction enregistrée, ou `null` (bouton masqué). */
export function getPlanInCalendar(): PlanInCalendarFn | null {
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Version React : le composant se met à jour quand la fonction est (dés)enregistrée. */
export function usePlanInCalendar(): PlanInCalendarFn | null {
  return useSyncExternalStore(subscribe, getPlanInCalendar, getPlanInCalendar);
}
