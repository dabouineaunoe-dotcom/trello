import { Check } from 'lucide-react';
import { useState } from 'react';
import p from '../pickers/pickers.module.css';
import { parseDate, toISO } from '@/lib/dates';
import { actions, useBoard, useCard, useMembers } from '@/store';
import type { CheckItem } from '@/types';
import { Avatar, Button, cx, DatePicker } from '@/ui';

interface ItemPickerProps {
  cardId: string;
  item: CheckItem;
  onClose: () => void;
}

/** Échéance d'un item de checklist (jour + heure). */
export function ItemDuePicker({ cardId, item, onClose }: ItemPickerProps) {
  const [value, setValue] = useState<Date | null>(() => parseDate(item.due));
  return (
    <div className={p.stack}>
      <DatePicker value={value} onChange={setValue} withTime defaultTime="17:00" ariaLabel="Échéance de l’élément" />
      <Button
        variant="primary"
        fullWidth
        disabled={!value}
        onClick={() => {
          if (value) actions.updateCheckItem(cardId, item.id, { due: toISO(value) });
          onClose();
        }}
      >
        Enregistrer
      </Button>
      {item.due ? (
        <Button
          variant="subtle"
          fullWidth
          onClick={() => {
            actions.updateCheckItem(cardId, item.id, { due: null });
            onClose();
          }}
        >
          Retirer l’échéance
        </Button>
      ) : null}
    </div>
  );
}

/** Membre responsable d'un item : membres du tableau. */
export function ItemMemberPicker({ cardId, item, onClose }: ItemPickerProps) {
  const card = useCard(cardId);
  const board = useBoard(card?.boardId);
  const people = useMembers(board?.memberIds ?? []);
  const assign = (memberId: string | null) => {
    actions.updateCheckItem(cardId, item.id, { memberId });
    onClose();
  };
  return (
    <div className={p.stack}>
      <ul className={p.rows}>
        {(board?.memberIds ?? []).map((id) => {
          const m = people[id];
          const selected = item.memberId === id;
          return (
            <li key={id}>
              <button type="button" className={cx(p.option, selected && p.optionSelected)} aria-pressed={selected} onClick={() => assign(selected ? null : id)}>
                <Avatar name={m?.name ?? ''} color={m?.color} {...(m?.avatarUrl ? { src: m.avatarUrl } : {})} tooltip={false} />
                <span className={p.optionText}>
                  <span className={p.optionTitle}>
                    {m?.name || 'Quelqu’un'}
                    {m?.isMe ? ' (vous)' : ''}
                  </span>
                </span>
                {selected ? <Check className={p.check} aria-hidden /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {item.memberId ? (
        <Button variant="subtle" fullWidth onClick={() => assign(null)}>
          Retirer le membre
        </Button>
      ) : null}
    </div>
  );
}
