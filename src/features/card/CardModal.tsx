import { AlignLeft, ArrowRight, Calendar, Copy, Image, Tag, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './CardModal.module.css';
import { CopyCardPicker } from './pickers/CopyCardPicker';
import { CoverPicker } from './pickers/CoverPicker';
import { DatesPicker } from './pickers/DatesPicker';
import { LabelsPicker } from './pickers/LabelsPicker';
import { MembersPicker } from './pickers/MembersPicker';
import { MoveCardPicker } from './pickers/MoveCardPicker';
import { actions, useCan, useCard, useList } from '@/store';
import { Button, InlineEdit, Modal, Popover, usePopover } from '@/ui';

type PickerComponent = (props: { cardId: string; onClose: () => void }) => ReactNode;

const PICKERS: { id: string; label: string; icon: ReactNode; Picker: PickerComponent }[] = [
  { id: 'labels', label: 'Étiquettes', icon: <Tag />, Picker: LabelsPicker },
  { id: 'members', label: 'Membres', icon: <Users />, Picker: MembersPicker },
  { id: 'dates', label: 'Dates', icon: <Calendar />, Picker: DatesPicker },
  { id: 'cover', label: 'Couverture', icon: <Image />, Picker: CoverPicker },
  { id: 'move', label: 'Déplacer', icon: <ArrowRight />, Picker: MoveCardPicker },
  { id: 'copy', label: 'Copier', icon: <Copy />, Picker: CopyCardPicker },
];

function PickerButton({ cardId, label, icon, Picker }: { cardId: string; label: string; icon: ReactNode; Picker: PickerComponent }) {
  const pop = usePopover();
  return (
    <>
      <Button {...pop.triggerProps} variant="subtle" alignStart fullWidth iconLeft={icon} pressed={pop.open || undefined}>
        {label}
      </Button>
      <Popover open={pop.open} onClose={pop.close} anchorRef={pop.anchorRef} title={label}>
        <Picker cardId={cardId} onClose={pop.close} />
      </Popover>
    </>
  );
}

/**
 * RENDU PROVISOIRE (équipe Carte) — fenêtre de carte : structure de référence (DESIGN.md § 7.3).
 * Montée par l'AppShell quand le hash vaut `#c-<id>` ; `onClose` revient au tableau.
 */
export function CardModal({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const card = useCard(cardId);
  const list = useList(card?.listId);
  const canEdit = useCan(card?.boardId, 'card.edit');
  if (!card) return null;

  return (
    <Modal open onClose={onClose} ariaLabel={`Carte : ${card.title}`} size="lg" align="top" padded={false}>
      <div className={styles.card}>
        <header className={styles.header}>
          <InlineEdit
            value={card.title}
            onSubmit={(title) => actions.updateCard(cardId, { title })}
            ariaLabel="Titre de la carte"
            multiline
            headingLevel={2}
            disabled={!canEdit}
            className={styles.title}
          />
          <p className={styles.where}>
            dans la liste <strong>{list?.title ?? '…'}</strong>
          </p>
        </header>

        <div className={styles.columns}>
          <div className={styles.main}>
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>
                <AlignLeft aria-hidden />
                Description
              </h3>
              {card.description ? (
                <p className={styles.description}>{card.description}</p>
              ) : (
                <p className={styles.placeholder}>Aucune description pour l’instant.</p>
              )}
            </section>
          </div>

          <aside className={styles.side} aria-label="Actions de la carte">
            <h3 className={styles.sideTitle}>Ajouter à la carte</h3>
            <div className={styles.sideButtons}>
              {PICKERS.map((p) => (
                <PickerButton key={p.id} cardId={cardId} label={p.label} icon={p.icon} Picker={p.Picker} />
              ))}
            </div>
          </aside>
        </div>
      </div>
    </Modal>
  );
}
