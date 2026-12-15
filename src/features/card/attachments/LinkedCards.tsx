import { Link2, Plus, Unlink } from 'lucide-react';
import { CardThumb } from './LinkedThumb';
import styles from './Attachments.module.css';
import { CardSearchList } from './SearchLists';
import { Section } from '../parts/Section';
import { actions, useLinkedCards } from '@/store';
import type { Card } from '@/types';
import { Button, IconButton, Popover, usePopover } from '@/ui';

/** « Cartes liées » : liens bidirectionnels, visibles des deux côtés (actions du store). */
export function LinkedCards({ card, canEdit }: { card: Card; canEdit: boolean }) {
  const linked = useLinkedCards(card.id);
  const pop = usePopover();
  if (card.linkedCardIds.length === 0) return null;
  return (
    <Section
      icon={<Link2 />}
      title="Cartes liées"
      actions={
        canEdit ? (
          <>
            <Button {...pop.triggerProps} size="sm" variant="subtle" iconLeft={<Plus />}>
              Lier une carte
            </Button>
            <Popover open={pop.open} onClose={pop.close} anchorRef={pop.anchorRef} title="Lier une carte">
              <CardSearchList
                boardId={card.boardId}
                excludeIds={[card.id, ...card.linkedCardIds]}
                onPick={(id) => {
                  actions.linkCards(card.id, id);
                  pop.close();
                }}
              />
            </Popover>
          </>
        ) : null
      }
    >
      <ul className={styles.thumbs} aria-label="Cartes liées">
        {card.linkedCardIds.map((id) => (
          <li key={id}>
            <CardThumb
              cardId={id}
              trailing={
                canEdit ? (
                  <IconButton
                    size="sm"
                    label={`Délier ${linked.find((c) => c.id === id)?.title ?? 'cette carte'}`}
                    icon={<Unlink />}
                    onClick={() => actions.unlinkCards(card.id, id)}
                  />
                ) : null
              }
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}
