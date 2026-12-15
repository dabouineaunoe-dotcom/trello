import { PickerPlaceholder } from './PickerPlaceholder';

export interface CopyCardPickerProps {
  cardId: string;
  onClose: () => void;
}

/**
 * RENDU PROVISOIRE (équipe Carte) — copier : titre, éléments conservés, destination.
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="…">`.
 */
export function CopyCardPicker({ onClose }: CopyCardPickerProps) {
  return <PickerPlaceholder what="La copie de la carte" onClose={onClose} />;
}
