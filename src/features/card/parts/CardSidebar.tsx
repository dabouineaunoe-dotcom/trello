import { Archive, ArrowRight, CalendarClock, CheckSquare, Clock, Copy, Eye, Image, LayoutTemplate, Paperclip, Share2, Tag, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './CardSidebar.module.css';
import { PickerPopover, type CardPicker } from './PickerPopover';
import { SharePicker } from './SharePicker';
import { AttachPicker } from '../attachments/AttachPicker';
import { AddChecklistPicker } from '../checklists/AddChecklistPicker';
import { usePlanInCalendar } from '../planHook';
import { CopyCardPicker } from '../pickers/CopyCardPicker';
import { CoverPicker } from '../pickers/CoverPicker';
import { DatesPicker } from '../pickers/DatesPicker';
import { LabelsPicker } from '../pickers/LabelsPicker';
import { MembersPicker } from '../pickers/MembersPicker';
import { MoveCardPicker } from '../pickers/MoveCardPicker';
import { actions, useMe } from '@/store';
import type { Card } from '@/types';
import { Button, toast } from '@/ui';

function PickerButton({ cardId, label, title, icon, picker }: { cardId: string; label: string; title?: string; icon: ReactNode; picker: CardPicker }) {
  return (
    <PickerPopover cardId={cardId} title={title ?? label} picker={picker}>
      {(pop) => (
        <Button {...pop.triggerProps} variant="subtle" alignStart fullWidth iconLeft={icon} pressed={pop.open || undefined}>
          {label}
        </Button>
      )}
    </PickerPopover>
  );
}

/** Colonne d'actions (≥ 1024 px) ; en dessous, grille de 2 sous le contenu. */
export function CardSidebar({ card, canEdit, canComment }: { card: Card; canEdit: boolean; canComment: boolean }) {
  const me = useMe();
  const plan = usePlanInCalendar();
  const watching = me.id !== '' && card.watchers.includes(me.id);
  const id = card.id;

  const toggleTemplate = () => {
    actions.setCardTemplate(id, !card.isTemplate);
    toast.success(card.isTemplate ? 'La carte n’est plus un modèle' : 'Modèle créé');
  };

  return (
    <aside className={styles.side} aria-label="Actions de la carte">
      {canEdit && !card.archived ? (
        <div className={styles.group}>
          <h3 className={styles.title}>Ajouter à la carte</h3>
          <div className={styles.buttons}>
            <PickerButton cardId={id} label="Membres" icon={<Users />} picker={MembersPicker} />
            <PickerButton cardId={id} label="Étiquettes" icon={<Tag />} picker={LabelsPicker} />
            <PickerButton cardId={id} label="Checklist" title="Ajouter une checklist" icon={<CheckSquare />} picker={AddChecklistPicker} />
            <PickerButton cardId={id} label="Dates" icon={<Clock />} picker={DatesPicker} />
            <PickerButton cardId={id} label="Pièce jointe" title="Joindre" icon={<Paperclip />} picker={AttachPicker} />
            {card.cover ? null : <PickerButton cardId={id} label="Couverture" icon={<Image />} picker={CoverPicker} />}
          </div>
        </div>
      ) : null}
      <div className={styles.group}>
        <h3 className={styles.title}>Actions</h3>
        <div className={styles.buttons}>
          {canEdit ? (
            <>
              <PickerButton cardId={id} label="Déplacer" title="Déplacer la carte" icon={<ArrowRight />} picker={MoveCardPicker} />
              <PickerButton cardId={id} label="Copier" title="Copier la carte" icon={<Copy />} picker={CopyCardPicker} />
              <Button variant="subtle" alignStart fullWidth iconLeft={<LayoutTemplate />} pressed={card.isTemplate} onClick={toggleTemplate}>
                {card.isTemplate ? 'Modèle' : 'Créer un modèle'}
              </Button>
            </>
          ) : null}
          {plan && canComment ? (
            <Button
              variant="subtle"
              alignStart
              fullWidth
              iconLeft={<CalendarClock />}
              title="Planifier dans l’agenda"
              aria-label="Planifier dans l’agenda"
              onClick={(e) => plan({ cardId: id, anchor: e.currentTarget })}
            >
              Planifier
            </Button>
          ) : null}
          {canComment ? (
            <Button variant="subtle" alignStart fullWidth iconLeft={<Eye />} pressed={watching} onClick={() => actions.toggleWatch(id)}>
              {watching ? 'Suivie' : 'Suivre'}
            </Button>
          ) : null}
          <PickerButton cardId={id} label="Partager" title="Partager la carte" icon={<Share2 />} picker={SharePicker} />
          {canEdit && !card.archived ? (
            <Button variant="subtle" alignStart fullWidth iconLeft={<Archive />} onClick={() => actions.archiveCard(id)}>
              Archiver
            </Button>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
