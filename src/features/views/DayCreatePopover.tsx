import { format } from 'date-fns';
import { useEffect, useState, type FormEvent } from 'react';
import styles from './CalendarView.module.css';
import { combineDateTime, LOCALE } from '@/lib/dates';
import { actions } from '@/store';
import type { List } from '@/types';
import { Button, Input, Popover, Select, toast } from '@/ui';

export interface DayCreatePopoverProps {
  target: { day: Date; anchor: { x: number; y: number } } | null;
  lists: readonly List[];
  onClose: () => void;
}

/** « Clic sur un jour = nouvelle carte datée » (SPEC §5.4) : titre, liste, heure. */
export function DayCreatePopover({ target, lists, onClose }: DayCreatePopoverProps) {
  const [title, setTitle] = useState('');
  const [listId, setListId] = useState(lists[0]?.id ?? '');
  const [time, setTime] = useState('18:00');

  useEffect(() => {
    if (target) setTitle('');
  }, [target]);
  useEffect(() => {
    if (!lists.some((l) => l.id === listId) && lists[0]) setListId(lists[0].id);
  }, [lists, listId]);

  if (!target) return null;
  const dayLabel = format(target.day, 'EEEE d MMMM', { locale: LOCALE });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !listId) return;
    const id = actions.createCard({ listId, title, due: combineDateTime(target.day, time) });
    if (id) {
      toast.success(`Carte créée pour le ${dayLabel}`);
      setTitle('');
    }
  };

  return (
    <Popover open onClose={onClose} anchorPoint={target.anchor} title={`Nouvelle carte · ${dayLabel}`} width={320}>
      {lists.length === 0 ? (
        <p className={styles.formHint}>Créez d’abord une liste dans la vue Tableau.</p>
      ) : (
        <form className={styles.form} onSubmit={submit}>
          <Input label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Que faut-il faire ?" required data-autofocus />
          <div className={styles.formRow}>
            <Select label="Liste" value={listId} onChange={(e) => setListId(e.target.value)} options={lists.map((l) => ({ value: l.id, label: l.title }))} wrapperClassName={styles.grow} />
            <Input label="Heure" type="time" value={time} onChange={(e) => setTime(e.target.value)} wrapperClassName={styles.timeField} />
          </div>
          <p className={styles.formHint}>Entrée crée la carte et garde le formulaire ouvert.</p>
          <Button type="submit" variant="primary" fullWidth disabled={!title.trim()}>
            Créer la carte
          </Button>
        </form>
      )}
    </Popover>
  );
}
