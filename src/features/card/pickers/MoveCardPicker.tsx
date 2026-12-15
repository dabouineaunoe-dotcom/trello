import { PickerPlaceholder } from './PickerPlaceholder';

export interface MoveCardPickerProps {
  cardId: string;
  onClose: () => void;
}

/**
 * RENDU PROVISOIRE (équipe Carte) — déplacer : tableau, liste, position.
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="…">`.
 */
export function MoveCardPicker({ onClose }: MoveCardPickerProps) {
  return <PickerPlaceholder what="Le déplacement de la carte" onClose={onClose} />;
}
