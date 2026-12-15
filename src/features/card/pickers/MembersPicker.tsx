import { PickerPlaceholder } from './PickerPlaceholder';

export interface MembersPickerProps {
  cardId: string;
  onClose: () => void;
}

/**
 * RENDU PROVISOIRE (équipe Carte) — membres : recherche (`searchPeople`), bascule.
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="…">`.
 */
export function MembersPicker({ onClose }: MembersPickerProps) {
  return <PickerPlaceholder what="Le choix des membres" onClose={onClose} />;
}
