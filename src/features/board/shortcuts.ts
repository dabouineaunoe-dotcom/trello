import type { QuickEditScreen } from './boardUi';

/** Raccourcis de la vue tableau (SPEC §5.6). `/`, `q` et `?` sont globaux (équipe Vues). */
export type BoardShortcut =
  | { kind: 'newCard' }
  | { kind: 'filter' }
  | { kind: 'archive' }
  | { kind: 'quickEdit'; screen: QuickEditScreen }
  | { kind: 'escape' };

const KEYS: Record<string, BoardShortcut> = {
  n: { kind: 'newCard' },
  f: { kind: 'filter' },
  c: { kind: 'archive' },
  e: { kind: 'quickEdit', screen: 'main' },
  l: { kind: 'quickEdit', screen: 'labels' },
  d: { kind: 'quickEdit', screen: 'dates' },
  m: { kind: 'quickEdit', screen: 'members' },
  Escape: { kind: 'escape' },
};

/** Vrai quand la frappe va dans un champ (aucun raccourci ne doit alors réagir). */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

/**
 * Raccourci correspondant à une frappe, ou `null` : touches modifiées, saisie dans un champ et
 * calque ouvert (modale, popover, menu : `layers > 0`) sont ignorés.
 */
export function shortcutFor(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target' | 'defaultPrevented'>, layers: number): BoardShortcut | null {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return null;
  if (isTyping(event.target) || layers > 0) return null;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  return KEYS[key] ?? null;
}
