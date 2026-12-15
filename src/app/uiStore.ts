import { create } from 'zustand';

/**
 * État d'interface du shell, partagé avec les fonctionnalités sans props :
 * - `CreateBoardDialog` (features/home) s'affiche quand `createBoardOpen` ;
 * - `GlobalSearch` (features/search) est montré en plein écran sur mobile quand `searchOpen` ;
 * - `ShortcutsHelp` (features/search) s'affiche quand `shortcutsOpen`.
 * Non persisté.
 */
interface AppUiState {
  createBoardOpen: boolean;
  searchOpen: boolean;
  shortcutsOpen: boolean;
  /** Tiroir de navigation (< 1024 px). */
  drawerOpen: boolean;
}

export const useAppUi = create<AppUiState>(() => ({
  createBoardOpen: false,
  searchOpen: false,
  shortcutsOpen: false,
  drawerOpen: false,
}));

const set = (patch: Partial<AppUiState>) => useAppUi.setState(patch);

/** Commandes du shell, appelables de partout (boutons, raccourcis clavier). */
export const appUi = {
  openCreateBoard: () => set({ createBoardOpen: true, drawerOpen: false }),
  closeCreateBoard: () => set({ createBoardOpen: false }),
  openSearch: () => set({ searchOpen: true, drawerOpen: false }),
  closeSearch: () => set({ searchOpen: false }),
  openShortcuts: () => set({ shortcutsOpen: true }),
  closeShortcuts: () => set({ shortcutsOpen: false }),
  openDrawer: () => set({ drawerOpen: true }),
  closeDrawer: () => set({ drawerOpen: false }),
};
