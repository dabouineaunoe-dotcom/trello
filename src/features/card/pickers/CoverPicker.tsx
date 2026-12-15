import { PickerPlaceholder } from './PickerPlaceholder';

export interface CoverPickerProps {
  cardId: string;
  onClose: () => void;
}

/**
 * RENDU PROVISOIRE (équipe Carte) — couverture : couleur ou image jointe, taille.
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="…">`.
 */
export function CoverPicker({ onClose }: CoverPickerProps) {
  return <PickerPlaceholder what="Le choix de la couverture" onClose={onClose} />;
}
