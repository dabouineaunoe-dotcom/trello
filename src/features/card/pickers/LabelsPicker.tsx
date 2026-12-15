import { PickerPlaceholder } from './PickerPlaceholder';

export interface LabelsPickerProps {
  cardId: string;
  onClose: () => void;
}

/**
 * RENDU PROVISOIRE (équipe Carte) — étiquettes : recherche, bascule, création, édition couleur/nom.
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="…">`.
 */
export function LabelsPicker({ onClose }: LabelsPickerProps) {
  return <PickerPlaceholder what="Le choix des étiquettes" onClose={onClose} />;
}
