import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowUpRight, Clock, GripVertical, MoreHorizontal, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import styles from './Checklists.module.css';
import { ItemDuePicker, ItemMemberPicker } from './ItemPickers';
import { dueStatus, formatDue, formatFull } from '@/lib/dates';
import { actions, useMembers } from '@/store';
import type { CheckItem } from '@/types';
import { Avatar, Button, Checkbox, cx, IconButton, Menu, Popover, Textarea, toast, usePopover } from '@/ui';

interface CheckItemRowProps {
  cardId: string;
  checklistId: string;
  item: CheckItem;
  index: number;
  canEdit: boolean;
}

/** Item de checklist : coche, édition en place, échéance, membre, glisser-déposer, menu. */
export function CheckItemRow({ cardId, checklistId, item, index, canEdit }: CheckItemRowProps) {
  const sortable = useSortable({ id: item.id, disabled: !canEdit, data: { checklistId } });
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const due = usePopover();
  const member = usePopover();
  const menu = usePopover('menu');
  const people = useMembers(item.memberId ? [item.memberId] : []);
  const person = item.memberId ? people[item.memberId] : undefined;
  const status = dueStatus(item);

  const save = () => {
    if (text.trim() && text.trim() !== item.text) actions.updateCheckItem(cardId, item.id, { text });
    setEditing(false);
  };
  const convert = () => {
    if (actions.convertCheckItemToCard(cardId, item.id)) toast.success('Élément converti en carte');
  };
  const remove = () => {
    const snapshot = { ...item };
    actions.deleteCheckItem(cardId, item.id);
    toast.undo('Élément supprimé', () => {
      const id = actions.addCheckItem(cardId, checklistId, snapshot.text, index);
      if (id) actions.updateCheckItem(cardId, id, { done: snapshot.done, due: snapshot.due ?? null, memberId: snapshot.memberId ?? null });
    });
  };

  return (
    <li
      ref={sortable.setNodeRef}
      style={{ transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }}
      className={cx(styles.item, sortable.isDragging && styles.itemDragging, editing && styles.itemEditing)}
    >
      {canEdit ? (
        <button type="button" className={styles.handle} aria-label={`Déplacer « ${item.text} »`} {...sortable.attributes} {...sortable.listeners}>
          <GripVertical aria-hidden />
        </button>
      ) : null}
      <Checkbox className={styles.itemCheck} checked={item.done} disabled={!canEdit} onChange={(done) => actions.updateCheckItem(cardId, item.id, { done })} aria-label={item.text} />
      {editing ? (
        <form
          className={styles.itemForm}
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            minRows={1}
            maxRows={6}
            aria-label="Texte de l’élément"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                save();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setEditing(false);
              }
            }}
          />
          <div className={styles.formRow}>
            <Button type="submit" size="sm" variant="primary">
              Enregistrer
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Annuler
            </Button>
          </div>
        </form>
      ) : (
        <>
          {canEdit ? (
            <button
              type="button"
              className={cx(styles.itemText, item.done && styles.itemDone)}
              onClick={() => {
                setText(item.text);
                setEditing(true);
              }}
              aria-label={`Modifier « ${item.text} »`}
            >
              {item.text}
            </button>
          ) : (
            <span className={cx(styles.itemText, item.done && styles.itemDone)}>{item.text}</span>
          )}
          <div className={styles.itemMeta}>
            {item.due ? (
              <button
                type="button"
                {...due.triggerProps}
                disabled={!canEdit}
                className={cx(styles.itemDue, styles[`due_${status}`])}
                title={`Échéance : ${formatFull(item.due)}`}
              >
                <Clock aria-hidden />
                {formatDue(item.due)}
              </button>
            ) : null}
            {person ? (
              <button type="button" {...member.triggerProps} disabled={!canEdit} className={styles.itemPerson} aria-label={`Assigné à ${person.name || 'Quelqu’un'}. Changer`}>
                <Avatar name={person.name} color={person.color} {...(person.avatarUrl ? { src: person.avatarUrl } : {})} size="xs" tooltip={false} />
              </button>
            ) : null}
            {canEdit ? (
              <div className={styles.itemTools}>
                {item.due ? null : <IconButton {...due.triggerProps} size="sm" label="Ajouter une échéance" icon={<Clock />} />}
                {person ? null : <IconButton {...member.triggerProps} size="sm" label="Assigner un membre" icon={<UserPlus />} />}
                <IconButton {...menu.triggerProps} size="sm" label="Actions de l’élément" icon={<MoreHorizontal />} />
              </div>
            ) : null}
          </div>
        </>
      )}
      <Popover open={due.open} onClose={due.close} anchorRef={due.anchorRef} title="Échéance de l’élément">
        <ItemDuePicker cardId={cardId} item={item} onClose={due.close} />
      </Popover>
      <Popover open={member.open} onClose={member.close} anchorRef={member.anchorRef} title="Assigner un membre">
        <ItemMemberPicker cardId={cardId} item={item} onClose={member.close} />
      </Popover>
      <Menu
        open={menu.open}
        onClose={menu.close}
        anchorRef={menu.anchorRef}
        title="Élément"
        items={[
          { id: 'convert', label: 'Convertir en carte', icon: <ArrowUpRight />, onSelect: () => convert() },
          { type: 'separator' },
          { id: 'delete', label: 'Supprimer', icon: <Trash2 />, danger: true, onSelect: remove },
        ]}
      />
    </li>
  );
}
