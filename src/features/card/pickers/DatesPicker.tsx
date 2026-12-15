import { PickerPlaceholder } from './PickerPlaceholder';

export interface DatesPickerProps {
  cardId: string;
  onClose: () => void;
}

/**
 * RENDU PROVISOIRE (équipe Carte) — dates : début, échéance avec heure, rappel (primitive `DatePicker`).
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="…">`.
 */
export function DatesPicker({ onClose }: DatesPickerProps) {
  return <PickerPlaceholder what="Le choix des dates" onClose={onClose} />;
}
