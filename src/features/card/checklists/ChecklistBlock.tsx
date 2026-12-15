import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CheckSquare, Eye, EyeOff, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AddItemForm } from './AddItemForm';
import { CheckItemRow } from './CheckItemRow';
import styles from './Checklists.module.css';
import { actions } from '@/store';
import type { Checklist } from '@/types';
import { Button, ConfirmDialog, cx, IconButton, InlineEdit } from '@/ui';

interface ChecklistBlockProps {
  cardId: string;
  checklist: Checklist;
  canEdit: boolean;
}

/** Une checklist : titre, progression, items triables, masquer les cochés, ajout, suppression. */
export function ChecklistBlock({ cardId, checklist, canEdit }: ChecklistBlockProps) {
  const [confirm, setConfirm] = useState(false);
  const { setNodeRef, isOver } = useDroppable({ id: `checklist:${checklist.id}`, data: { checklistId: checklist.id }, disabled: !canEdit });
  const total = checklist.items.length;
  const done = checklist.items.filter((i) => i.done).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const visible = checklist.hideCompleted ? checklist.items.filter((i) => !i.done) : checklist.items;
  const titleId = `cl-${checklist.id}`;

  return (
    <section className={styles.checklist} aria-labelledby={titleId}>
      <div className={styles.head}>
        <CheckSquare className={styles.headIcon} aria-hidden />
        <div className={styles.headTitle} id={titleId}>
          <InlineEdit
            value={checklist.title}
            onSubmit={(title) => actions.updateChecklist(cardId, checklist.id, { title })}
            ariaLabel="Titre de la checklist"
            headingLevel={3}
            disabled={!canEdit}
            className={styles.title}
          />
        </div>
        <div className={styles.headActions}>
          {done > 0 ? (
            <Button
              size="sm"
              variant="subtle"
              iconLeft={checklist.hideCompleted ? <Eye /> : <EyeOff />}
              disabled={!canEdit}
              onClick={() => actions.updateChecklist(cardId, checklist.id, { hideCompleted: !checklist.hideCompleted })}
            >
              {checklist.hideCompleted ? `Afficher les cochés (${done})` : 'Masquer les cochés'}
            </Button>
          ) : null}
          {canEdit ? <IconButton size="sm" variant="subtle" label={`Supprimer la checklist ${checklist.title}`} icon={<Trash2 />} onClick={() => setConfirm(true)} /> : null}
        </div>
      </div>

      <div className={styles.progress}>
        <span className={styles.percent}>{percent} %</span>
        <div
          className={styles.bar}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={`Progression : ${done} sur ${total}`}
        >
          <span className={cx(styles.fill, percent === 100 && styles.fillDone)} style={{ width: `${percent}%` }} />
        </div>
      </div>

      <SortableContext items={visible.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className={cx(styles.items, isOver && styles.itemsOver)} aria-label={`Éléments de ${checklist.title}`}>
          {visible.map((item) => (
            <CheckItemRow key={item.id} cardId={cardId} checklistId={checklist.id} item={item} index={checklist.items.indexOf(item)} canEdit={canEdit} />
          ))}
        </ul>
      </SortableContext>
      {checklist.hideCompleted && done > 0 && visible.length === 0 ? <p className={styles.allDone}>Tout est coché !</p> : null}
      {canEdit ? <AddItemForm cardId={cardId} checklistId={checklist.id} /> : null}

      <ConfirmDialog
        open={confirm}
        title={`Supprimer « ${checklist.title} » ?`}
        message={total > 0 ? `Ses ${total} élément${total > 1 ? 's' : ''} seront supprimés avec elle.` : 'Cette checklist est vide.'}
        confirmLabel="Supprimer la checklist"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          actions.deleteChecklist(cardId, checklist.id);
        }}
      />
    </section>
  );
}
