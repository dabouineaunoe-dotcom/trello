import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { ChecklistBlock } from './ChecklistBlock';
import styles from './Checklists.module.css';
import { resolveItemDrop } from '../lib/checklistDrop';
import { actions } from '@/store';
import type { Card } from '@/types';

const ANNOUNCEMENTS = {
  onDragStart: () => 'Élément saisi. Flèches haut et bas pour le déplacer, Espace pour le déposer, Échap pour annuler.',
  onDragOver: () => 'Élément au-dessus d’une nouvelle position.',
  onDragEnd: ({ over }: { over: unknown }) => (over ? 'Élément déposé.' : 'Élément reposé à sa place.'),
  onDragCancel: () => 'Déplacement annulé.',
};

/** Les checklists de la carte, avec glisser-déposer des items (souris, tactile, clavier). */
export function Checklists({ card, canEdit }: { card: Card; canEdit: boolean }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  if (card.checklists.length === 0) return null;

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const target = resolveItemDrop(card.checklists, String(active.id), over ? String(over.id) : null);
    if (target) actions.moveCheckItem(card.id, String(active.id), target.checklistId, target.index);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements: ANNOUNCEMENTS, screenReaderInstructions: { draggable: 'Appuyez sur Espace pour saisir l’élément.' } }}
    >
      <div className={styles.list}>
        {card.checklists.map((cl) => (
          <ChecklistBlock key={cl.id} cardId={card.id} checklist={cl} canEdit={canEdit} />
        ))}
      </div>
    </DndContext>
  );
}
