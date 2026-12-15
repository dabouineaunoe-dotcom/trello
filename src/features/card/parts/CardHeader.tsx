import { Eye } from 'lucide-react';
import styles from './CardHeader.module.css';
import { PickerPopover } from './PickerPopover';
import { MoveCardPicker } from '../pickers/MoveCardPicker';
import { actions, useBoard, useList, useMe } from '@/store';
import type { Card } from '@/types';
import { Checkbox, InlineEdit, Tooltip } from '@/ui';

/** En-tête : case « terminée », titre éditable, « dans la liste X » (ouvre « Déplacer »). */
export function CardHeader({ card, canEdit }: { card: Card; canEdit: boolean }) {
  const list = useList(card.listId);
  const board = useBoard(card.boardId);
  const me = useMe();
  const watching = me.id !== '' && card.watchers.includes(me.id);
  const listName = list?.title ?? 'Liste inconnue';

  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <Tooltip content={card.dueComplete ? 'Marquer comme non terminée' : 'Marquer comme terminée'} describe={false}>
          <span className={styles.done}>
            <Checkbox
              shape="round"
              size="lg"
              checked={card.dueComplete}
              disabled={!canEdit}
              onChange={(v) => actions.setDueComplete(card.id, v)}
              aria-label={card.dueComplete ? 'Carte terminée. Marquer comme non terminée' : 'Marquer la carte comme terminée'}
            />
          </span>
        </Tooltip>
        <InlineEdit
          value={card.title}
          onSubmit={(title) => actions.updateCard(card.id, { title })}
          ariaLabel="Titre de la carte"
          multiline
          headingLevel={2}
          disabled={!canEdit}
          maxLength={512}
          className={styles.title}
        />
      </div>
      <p className={styles.where}>
        <span>dans la liste </span>
        {canEdit ? (
          <PickerPopover cardId={card.id} title="Déplacer la carte" picker={MoveCardPicker}>
            {(pop) => (
              <button {...pop.triggerProps} type="button" className={styles.listLink} aria-label={`Liste ${listName}. Déplacer la carte`}>
                {listName}
              </button>
            )}
          </PickerPopover>
        ) : (
          <strong className={styles.listName}>{listName}</strong>
        )}
        {board ? <span className={styles.board}> · {board.title}</span> : null}
        {watching ? (
          <span className={styles.watching}>
            <Eye aria-hidden />
            Suivie
          </span>
        ) : null}
      </p>
    </header>
  );
}
