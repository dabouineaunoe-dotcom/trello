import { addDays } from 'date-fns';
import { useState } from 'react';
import styles from './dates.module.css';
import p from './pickers.module.css';
import { REMINDER_OPTIONS } from '../lib/reminders';
import { formatDay, formatTime, parseDate, toISO } from '@/lib/dates';
import { actions, useCan, useCard } from '@/store';
import { Button, Checkbox, cx, DatePicker, Select } from '@/ui';

export interface DatesPickerProps {
  cardId: string;
  onClose: () => void;
}

type Target = 'start' | 'due';

function defaultDue(): Date {
  const d = addDays(new Date(), 1);
  d.setHours(17, 0, 0, 0);
  return d;
}

/**
 * Dates : début, échéance avec heure, rappel (primitive `DatePicker`).
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="Dates">`.
 */
export function DatesPicker({ cardId, onClose }: DatesPickerProps) {
  const card = useCard(cardId);
  const canEdit = useCan(card?.boardId, 'card.edit');
  const [start, setStart] = useState<Date | null>(() => parseDate(card?.start));
  const [due, setDue] = useState<Date | null>(() => parseDate(card?.due) ?? (card?.start ? null : defaultDue()));
  const [startOn, setStartOn] = useState(Boolean(card?.start));
  const [dueOn, setDueOn] = useState(Boolean(card?.due) || !card?.start);
  const [target, setTarget] = useState<Target>(card?.start && !card.due ? 'start' : 'due');
  const [reminder, setReminder] = useState(card?.reminderMinutes === undefined ? 'none' : String(card.reminderMinutes));
  if (!card) return null;

  const pick = (date: Date) => {
    if (target === 'start') {
      const day = new Date(date);
      day.setHours(0, 0, 0, 0);
      setStart(day);
      setStartOn(true);
    } else {
      setDue(date);
      setDueOn(true);
    }
  };

  const save = () => {
    const nextDue = dueOn && due ? toISO(due) : null;
    actions.setCardDates(cardId, {
      start: startOn && start ? toISO(start) : null,
      due: nextDue,
      reminderMinutes: nextDue && reminder !== 'none' ? Number(reminder) : null,
    });
    onClose();
  };

  const clear = () => {
    actions.setCardDates(cardId, { start: null, due: null, reminderMinutes: null });
    onClose();
  };

  const field = (which: Target, label: string, on: boolean, setOn: (v: boolean) => void, value: Date | null) => (
    <div className={cx(styles.field, target === which && styles.fieldActive)}>
      <Checkbox checked={on} disabled={!canEdit} onChange={setOn} aria-label={`Activer : ${label}`} />
      <button type="button" className={styles.fieldButton} aria-pressed={target === which} onClick={() => setTarget(which)} disabled={!canEdit}>
        <span className={styles.fieldLabel}>
          {label}
          {which === 'due' && value ? ` · ${formatTime(value)}` : ''}
        </span>
        <span className={cx(styles.fieldValue, !on && styles.fieldOff)}>
          {value ? formatDay(value) : 'Choisir un jour'}
        </span>
      </button>
    </div>
  );

  return (
    <div className={p.stack}>
      <DatePicker
        value={target === 'start' ? start : due}
        onChange={pick}
        withTime={target === 'due'}
        defaultTime="17:00"
        rangeStart={target === 'due' && startOn ? start : dueOn ? due : null}
        ariaLabel={target === 'start' ? 'Calendrier : date de début' : 'Calendrier : échéance'}
      />
      <div className={p.twoCols}>
        {field('start', 'Début', startOn, setStartOn, start)}
        {field('due', 'Échéance', dueOn, setDueOn, due)}
      </div>
      <Select
        label="Rappel"
        value={reminder}
        onChange={(e) => setReminder(e.target.value)}
        options={REMINDER_OPTIONS}
        disabled={!canEdit || !dueOn}
        hint={dueOn ? 'Le rappel est envoyé aux membres et aux personnes qui suivent la carte.' : 'Ajoutez une échéance pour programmer un rappel.'}
      />
      {canEdit ? (
        <div className={p.stack}>
          <Button variant="primary" fullWidth onClick={save}>
            Enregistrer
          </Button>
          {card.start || card.due ? (
            <Button variant="subtle" fullWidth onClick={clear}>
              Retirer les dates
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
