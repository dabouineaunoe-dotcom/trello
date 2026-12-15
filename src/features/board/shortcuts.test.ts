import { describe, expect, it } from 'vitest';
import { shortcutFor } from './shortcuts';

const press = (key: string, extra: Partial<KeyboardEvent> = {}) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  defaultPrevented: false,
  target: document.body,
  ...extra,
});

describe('raccourcis de la vue tableau', () => {
  it('associe les touches aux commandes', () => {
    expect(shortcutFor(press('n'), 0)).toEqual({ kind: 'newCard' });
    expect(shortcutFor(press('F'), 0)).toEqual({ kind: 'filter' });
    expect(shortcutFor(press('l'), 0)).toEqual({ kind: 'quickEdit', screen: 'labels' });
    expect(shortcutFor(press('Escape'), 0)).toEqual({ kind: 'escape' });
    expect(shortcutFor(press('q'), 0)).toBeNull();
    expect(shortcutFor(press('/'), 0)).toBeNull();
  });

  it('s’abstient pendant une saisie, avec un modificateur ou un calque ouvert', () => {
    const input = document.createElement('input');
    expect(shortcutFor(press('n', { target: input }), 0)).toBeNull();
    expect(shortcutFor(press('n', { ctrlKey: true }), 0)).toBeNull();
    expect(shortcutFor(press('n'), 1)).toBeNull();
    expect(shortcutFor(press('n', { defaultPrevented: true }), 0)).toBeNull();
  });
});
