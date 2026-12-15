import type { Announcements, ScreenReaderInstructions } from '@dnd-kit/core';

/** Décrit un élément glissable ou une cible (« la carte « X » », « la liste « À faire » »). */
export type Describe = (id: string | number) => string;
/** Position lisible d'une carte ou d'une liste (« position 2 sur 5 de la liste « En cours » »). */
export type Locate = (id: string | number, overId?: string | number) => string;

export const screenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    'Pour déplacer cet élément, appuyez sur Espace. Utilisez ensuite les flèches pour le déplacer, ' +
    'Espace ou Entrée pour le déposer, Échap pour annuler.',
};

/** Annonces en français du glisser-déposer (lecteurs d'écran). */
export function frenchAnnouncements(describe: Describe, locate: Locate): Announcements {
  return {
    onDragStart: ({ active }) => `Vous avez saisi ${describe(active.id)}, ${locate(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${capitalize(describe(active.id))} est maintenant ${locate(active.id, over.id)}.` : `${capitalize(describe(active.id))} n’est plus au-dessus d’une zone de dépôt.`,
    onDragEnd: ({ active, over }) =>
      over ? `${capitalize(describe(active.id))} a été déposée ${locate(active.id, over.id)}.` : `${capitalize(describe(active.id))} a été relâchée sans être déplacée.`,
    onDragCancel: ({ active }) => `Déplacement annulé. ${capitalize(describe(active.id))} est revenue à sa place.`,
  };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
