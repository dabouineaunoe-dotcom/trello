import { create } from 'zustand';
import { navigate } from '@/app/router';
import { registerPlanInCalendar } from '@/features/card/planHook';
import { useStore } from '@/store';
import type { ID } from '@/types';

/**
 * État d'interface du Planner, non persisté : carte à planifier (bouton « Planifier dans
 * l'agenda » de la carte, ou carte glissée), consommée par le Planner à son affichage.
 */
interface PlannerUiState {
  pendingCardId: ID | null;
}

export const usePlannerUi = create<PlannerUiState>(() => ({ pendingCardId: null }));

export const plannerUi = {
  planCard: (cardId: ID) => usePlannerUi.setState({ pendingCardId: cardId }),
  clearPending: () => usePlannerUi.setState({ pendingCardId: null }),
};

/**
 * Ouvre le Planner pour planifier une carte. Depuis la fenêtre de carte (`#c-…`), on revient
 * d'abord au tableau (la fenêtre se ferme), puis on ouvre `#planner` par-dessus.
 */
export function openPlannerFor(cardId: ID): void {
  plannerUi.planCard(cardId);
  const card = useStore.getState().cards[cardId];
  if (card && window.location.hash.startsWith('#c-')) {
    window.addEventListener('hashchange', () => window.setTimeout(() => navigate({ name: 'planner' }), 0), { once: true });
    navigate({ name: 'board', boardId: card.boardId });
    return;
  }
  navigate({ name: 'planner' });
}

// Bouton « Planifier dans l'agenda » de la fenêtre de carte (équipe Carte), enregistré une fois
// au chargement du module Planner (monté par l'AppShell).
registerPlanInCalendar(({ cardId }) => openPlannerFor(cardId));
