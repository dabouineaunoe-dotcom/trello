import { create } from 'zustand';
import type { ID } from '@/types';

/**
 * État d'interface de la vue tableau (non persisté) : carte survolée (raccourcis), formulaire
 * d'ajout de carte ouvert, édition rapide, filtre et menu du tableau. Partagé entre les
 * composants de `features/board` sans faire circuler de props.
 */
export type QuickEditScreen = 'main' | 'labels' | 'members' | 'dates' | 'cover' | 'move' | 'copy';

export interface QuickEditState {
  cardId: ID;
  /** Point d'ancrage du popover (coin de la carte, ou position du clic droit). */
  point: { x: number; y: number };
  screen: QuickEditScreen;
}

export interface ComposerState {
  listId: ID;
  position: 'top' | 'bottom';
  /** Formulaire ouvert juste sous cette carte (raccourci `n` sur une carte survolée). */
  afterCardId?: ID;
}

interface BoardUiState {
  hoveredCardId: ID | null;
  composer: ComposerState | null;
  /** Brouillons des formulaires d'ajout, par liste : survivent à la fermeture. */
  drafts: Record<ID, string>;
  quickEdit: QuickEditState | null;
  filterOpen: boolean;
  menuOpen: boolean;
  /** Écran du menu du tableau ouvert directement (« Membres » depuis les avatars…). */
  menuSection: string | null;
  /** Horodatage de la dernière fin de glisser : le clic qui suit ne doit pas ouvrir la carte. */
  lastDragEnd: number;
}

export const useBoardUi = create<BoardUiState>(() => ({
  hoveredCardId: null,
  composer: null,
  drafts: {},
  quickEdit: null,
  filterOpen: false,
  menuOpen: false,
  menuSection: null,
  lastDragEnd: 0,
}));

const set = (patch: Partial<BoardUiState>) => useBoardUi.setState(patch);

/** Point d'ancrage par défaut d'une carte affichée : son coin haut droit. */
export function cardAnchor(cardId: ID): { x: number; y: number } | null {
  const el = document.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.right - 8, y: r.top + 8 };
}

export const boardUi = {
  hover: (cardId: ID | null) => {
    if (useBoardUi.getState().hoveredCardId !== cardId) set({ hoveredCardId: cardId });
  },
  openComposer: (listId: ID, position: 'top' | 'bottom' = 'bottom', afterCardId?: ID) =>
    set({ composer: afterCardId ? { listId, position, afterCardId } : { listId, position } }),
  closeComposer: () => set({ composer: null }),
  setDraft: (listId: ID, text: string) => set({ drafts: { ...useBoardUi.getState().drafts, [listId]: text } }),
  openQuickEdit: (cardId: ID, screen: QuickEditScreen = 'main', point?: { x: number; y: number }) => {
    const at = point ?? cardAnchor(cardId);
    if (at) set({ quickEdit: { cardId, point: at, screen } });
  },
  setQuickEditScreen: (screen: QuickEditScreen) => {
    const current = useBoardUi.getState().quickEdit;
    if (current) set({ quickEdit: { ...current, screen } });
  },
  closeQuickEdit: () => set({ quickEdit: null }),
  setFilterOpen: (open: boolean) => set({ filterOpen: open }),
  openMenu: (section: string | null = null) => set({ menuOpen: true, menuSection: section, quickEdit: null }),
  closeMenu: () => set({ menuOpen: false, menuSection: null }),
  markDragEnd: () => set({ lastDragEnd: Date.now() }),
  /** Vrai juste après un glisser : le clic de fin ne doit pas naviguer. */
  justDragged: () => Date.now() - useBoardUi.getState().lastDragEnd < 250,
  reset: () => set({ hoveredCardId: null, composer: null, quickEdit: null, filterOpen: false, menuOpen: false, menuSection: null }),
};
