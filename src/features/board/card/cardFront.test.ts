import { describe, expect, it } from 'vitest';
import { customFieldText, dueBadge, frontFields, plural } from './cardFront';
import type { CustomFieldDef } from '@/types';

const NOW = new Date('2026-12-15T10:00:00Z');

describe('recto de carte', () => {
  it('colore l’échéance selon son statut', () => {
    expect(dueBadge({ due: '2026-12-14T10:00:00Z', dueComplete: false }, NOW)?.status).toBe('overdue');
    expect(dueBadge({ due: '2026-12-15T20:00:00Z', dueComplete: false }, NOW)?.status).toBe('soon');
    expect(dueBadge({ due: '2026-12-25T10:00:00Z', dueComplete: false }, NOW)?.status).toBe('later');
    expect(dueBadge({ due: '2026-12-14T10:00:00Z', dueComplete: true }, NOW)?.status).toBe('complete');
    expect(dueBadge({ dueComplete: false }, NOW)).toBeNull();
    expect(dueBadge({ due: '2026-12-14T10:00:00Z', dueComplete: false }, NOW)?.spoken).toContain('en retard');
  });

  it('affiche les champs personnalisés non vides', () => {
    const list: CustomFieldDef = { id: 'f1', name: 'Taille', type: 'list', showOnFront: true, options: [{ id: 'o1', label: 'M' }] };
    const box: CustomFieldDef = { id: 'f2', name: 'Validé', type: 'checkbox', showOnFront: true };
    const hidden: CustomFieldDef = { id: 'f3', name: 'Secret', type: 'text', showOnFront: false };
    expect(customFieldText(list, 'o1')).toBe('Taille : M');
    expect(customFieldText(list, 'zz')).toBeNull();
    expect(customFieldText(box, false)).toBeNull();
    expect(customFieldText(box, true)).toBe('Validé');
    expect(frontFields({ customFields: [list, box, hidden] }, { customFieldValues: { f1: 'o1', f2: true, f3: 'x' } })).toEqual([
      { id: 'f1', text: 'Taille : M' },
      { id: 'f2', text: 'Validé' },
    ]);
  });

  it('accorde les nombres', () => {
    expect(plural(1, 'commentaire', 'commentaires')).toBe('1 commentaire');
    expect(plural(3, 'commentaire', 'commentaires')).toBe('3 commentaires');
  });
});
