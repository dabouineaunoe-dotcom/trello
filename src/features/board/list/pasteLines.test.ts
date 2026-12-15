import { describe, expect, it } from 'vitest';
import { joinLines, splitPastedLines } from './pasteLines';

describe('collage multiligne', () => {
  it('découpe en lignes utiles et retire les puces', () => {
    expect(splitPastedLines('- Acheter du pain\n\n* Appeler Léa\r\n3. Relire le devis\n   \nFin')).toEqual([
      'Acheter du pain',
      'Appeler Léa',
      'Relire le devis',
      'Fin',
    ]);
  });

  it('garde une ligne simple telle quelle', () => {
    expect(splitPastedLines('  Une tâche  ')).toEqual(['Une tâche']);
    expect(splitPastedLines('\n\n')).toEqual([]);
  });

  it('peut tout réunir en un titre', () => {
    expect(joinLines('Un\n  deux \r\ntrois')).toBe('Un deux trois');
  });
});
