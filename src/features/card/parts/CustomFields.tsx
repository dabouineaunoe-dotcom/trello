import { SlidersHorizontal } from 'lucide-react';
import { CustomFieldInput } from './CustomFieldInput';
import styles from './CustomFields.module.css';
import { Section } from './Section';
import { useBoard } from '@/store';
import type { Card } from '@/types';

/** Champs personnalisés du tableau, modifiables sur la carte. */
export function CustomFields({ card, canEdit }: { card: Card; canEdit: boolean }) {
  const board = useBoard(card.boardId);
  const defs = board?.customFields ?? [];
  if (defs.length === 0) return null;
  return (
    <Section icon={<SlidersHorizontal />} title="Champs personnalisés">
      <div className={styles.grid}>
        {defs.map((def) => (
          <CustomFieldInput key={def.id} cardId={card.id} def={def} value={card.customFieldValues[def.id]} disabled={!canEdit} />
        ))}
      </div>
    </Section>
  );
}
