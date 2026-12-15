/** Titre maximal d'une carte créée depuis le formulaire rapide. */
export const MAX_CARD_TITLE = 512;

/**
 * Lignes d'un texte collé, nettoyées : puces et numéros en tête retirés, lignes vides ignorées.
 * Plus d'une ligne → le formulaire propose « Créer N cartes ».
 */
export function splitPastedLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '').trim())
    .filter((line) => line.length > 0)
    .map((line) => line.slice(0, MAX_CARD_TITLE));
}

/** Titre unique à partir d'un texte multiligne (« Une seule carte »). */
export function joinLines(text: string): string {
  return text.replace(/\s*\r?\n\s*/g, ' ').trim();
}
