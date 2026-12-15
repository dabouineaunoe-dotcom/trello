import { createStore } from 'zustand/vanilla';

export type ToastTone = 'neutral' | 'success' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
  /** Durée d'affichage en ms ; `0` = jusqu'à fermeture manuelle. */
  duration: number;
}

export interface ToastOptions {
  tone?: ToastTone;
  action?: ToastAction;
  duration?: number;
}

interface ToastState {
  items: ToastItem[];
}

const MAX_VISIBLE = 3;
let nextId = 1;

/** État des toasts : module pur, utilisable hors React (le store métier s'en sert pour « Annuler »). */
export const toastStore = createStore<ToastState>(() => ({ items: [] }));

function show(message: string, options: ToastOptions = {}): number {
  const id = nextId++;
  const item: ToastItem = {
    id,
    message,
    tone: options.tone ?? 'neutral',
    duration: options.duration ?? (options.action ? 8000 : 4000),
    ...(options.action ? { action: options.action } : {}),
  };
  toastStore.setState((s) => ({ items: [...s.items, item].slice(-MAX_VISIBLE) }));
  return id;
}

function dismiss(id: number): void {
  toastStore.setState((s) => ({ items: s.items.filter((t) => t.id !== id) }));
}

/**
 * API des toasts.
 * @example toast.show('Lien copié')
 * @example toast.undo('Carte archivée', () => actions.restoreCard(id))
 */
export const toast = {
  show,
  success: (message: string, options?: Omit<ToastOptions, 'tone'>) => show(message, { ...options, tone: 'success' }),
  error: (message: string, options?: Omit<ToastOptions, 'tone'>) => show(message, { ...options, tone: 'error', duration: options?.duration ?? 7000 }),
  /** Toast avec action « Annuler » (SPEC §5.6). */
  undo: (message: string, onUndo: () => void) => show(message, { action: { label: 'Annuler', onClick: onUndo } }),
  dismiss,
  clear: () => toastStore.setState({ items: [] }),
};
