import { useDestination } from './Destination';
import p from './pickers.module.css';
import { actions, useCan, useCard } from '@/store';
import { Button } from '@/ui';

export interface MoveCardPickerProps {
  cardId: string;
  onClose: () => void;
}

/**
 * Déplacer : tableau, liste, position (toast « Annuler »).
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="Déplacer la carte">`.
 */
export function MoveCardPicker({ cardId, onClose }: MoveCardPickerProps) {
  const card = useCard(cardId);
  const canEdit = useCan(card?.boardId, 'card.edit');
  const dest = useDestination(card, 'move');
  if (!card) return null;
  if (!canEdit) return <p className={p.note}>Vous n’avez pas le droit de déplacer les cartes de ce tableau.</p>;

  const move = () => {
    actions.moveCard(cardId, { listId: dest.value.listId, index: dest.value.index }, { undoable: true });
    onClose();
  };

  return (
    <form
      className={p.stack}
      onSubmit={(e) => {
        e.preventDefault();
        move();
      }}
    >
      {dest.fields}
      {dest.value.boardId !== card.boardId ? (
        <p className={p.note}>Les étiquettes sont recréées sur le tableau cible ; les champs personnalisés propres à ce tableau sont retirés.</p>
      ) : null}
      <Button type="submit" variant="primary" fullWidth disabled={!dest.valid}>
        Déplacer
      </Button>
    </form>
  );
}
