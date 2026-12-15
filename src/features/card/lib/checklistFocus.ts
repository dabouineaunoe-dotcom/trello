/**
 * Checklist tout juste créée depuis « Ajouter la checklist » : son formulaire d'ajout d'élément
 * s'ouvre de lui-même, avec le focus. Une seule demande à la fois, consommée au montage.
 */
let requested: string | null = null;

/** Demande l'ouverture du formulaire d'ajout de la checklist `checklistId` à son montage. */
export function requestItemForm(checklistId: string): void {
  requested = checklistId;
}

/** Lecture pure (sans effet de bord) : le formulaire de `checklistId` doit-il s'ouvrir seul ? */
export function isItemFormRequested(checklistId: string): boolean {
  return requested === checklistId;
}

/** Retire la demande une fois servie (idempotent). */
export function clearItemFormRequest(checklistId: string): void {
  if (requested === checklistId) requested = null;
}
