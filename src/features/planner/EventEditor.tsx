import { StickyNote, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import styles from './EventEditor.module.css';
import { routeHash } from '@/app/router';
import { combineDateTime, toDateInputValue, toTimeInputValue } from '@/lib/dates';
import type { CalendarInfo } from '@/platform';
import { useCard } from '@/store';
import { Button, Checkbox, ConfirmDialog, Input, Modal, Select, Textarea } from '@/ui';

/** Brouillon d'événement édité (création ou modification). */
export interface EventDraft {
  /** Absent = création. */
  id?: string;
  calendarId: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  location: string;
  description: string;
  cardId?: string;
}

export interface EventEditorProps {
  draft: EventDraft | null;
  calendars: readonly CalendarInfo[];
  busy: boolean;
  error: string | null;
  onSave: (draft: EventDraft, originalCalendarId?: string) => void;
  onDelete: (draft: EventDraft) => void;
  onClose: () => void;
}

function fromForm(day: string, startTime: string, endTime: string, allDay: boolean): { start: Date; end: Date } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const base = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (allDay) return { start: base, end: new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1) };
  const start = new Date(combineDateTime(base, startTime));
  const end = new Date(combineDateTime(base, endTime));
  return end > start ? { start, end } : null;
}

/** Création / modification d'un événement : titre, horaires, lieu, description, agenda. */
export function EventEditor({ draft, calendars, busy, error, onSave, onDelete, onClose }: EventEditorProps) {
  const [title, setTitle] = useState('');
  const [day, setDay] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [allDay, setAllDay] = useState(false);
  const [calendarId, setCalendarId] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [confirming, setConfirming] = useState(false);
  const card = useCard(draft?.cardId);

  useEffect(() => {
    if (!draft) return;
    setTitle(draft.title);
    setDay(toDateInputValue(draft.start));
    setStartTime(toTimeInputValue(draft.start));
    setEndTime(toTimeInputValue(draft.end));
    setAllDay(draft.allDay);
    setCalendarId(draft.calendarId);
    setLocation(draft.location);
    setDescription(draft.description);
    setConfirming(false);
  }, [draft]);

  if (!draft) return null;
  const isNew = !draft.id;
  const original = calendars.find((c) => c.id === draft.calendarId);
  const readOnly = !isNew && original?.writable === false;
  const targets = calendars.filter((c) => c.writable || c.id === draft.calendarId);
  const times = fromForm(day, startTime, endTime, allDay);
  const timeError = !allDay && day && !times ? 'La fin doit être après le début.' : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !times || readOnly) return;
    onSave({ ...draft, title: title.trim(), calendarId, start: times.start, end: times.end, allDay, location: location.trim(), description }, draft.id ? draft.calendarId : undefined);
  };

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={isNew ? 'Nouvel événement' : readOnly ? 'Événement' : 'Modifier l’événement'}
        size="md"
        closeOnBackdrop={false}
        footer={
          <div className={styles.footer}>
            {!isNew && !readOnly ? (
              <Button variant="ghost" iconLeft={<Trash2 />} className={styles.delete} onClick={() => setConfirming(true)} disabled={busy}>
                Supprimer
              </Button>
            ) : null}
            <span className={styles.spacer} />
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              {readOnly ? 'Fermer' : 'Annuler'}
            </Button>
            {readOnly ? null : (
              <Button variant="primary" type="submit" form="planner-event-form" loading={busy} disabled={!title.trim() || !times}>
                {isNew ? 'Créer l’événement' : 'Enregistrer'}
              </Button>
            )}
          </div>
        }
      >
        <form id="planner-event-form" className={styles.form} onSubmit={submit}>
          {readOnly ? <p className={styles.note}>Cet agenda est en lecture seule : l’événement ne peut pas être modifié ici.</p> : null}
          {card ? (
            <a className={styles.card} href={routeHash({ name: 'card', cardId: card.id })}>
              <StickyNote aria-hidden /> <span>Temps de travail pour la carte « {card.title} »</span>
            </a>
          ) : null}
          <Input label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} required disabled={readOnly} data-autofocus />
          <div className={styles.when}>
            <Input label="Date" type="date" value={day} onChange={(e) => setDay(e.target.value)} required disabled={readOnly} wrapperClassName={styles.date} />
            {allDay ? null : (
              <>
                <Input label="Début" type="time" step={900} value={startTime} onChange={(e) => setStartTime(e.target.value)} disabled={readOnly} wrapperClassName={styles.time} />
                <Input label="Fin" type="time" step={900} value={endTime} onChange={(e) => setEndTime(e.target.value)} disabled={readOnly} error={timeError} wrapperClassName={styles.time} />
              </>
            )}
          </div>
          <Checkbox checked={allDay} onChange={setAllDay} label="Journée entière" disabled={readOnly} />
          <Select
            label="Agenda"
            value={calendarId}
            onChange={(e) => setCalendarId(e.target.value)}
            options={targets.map((c) => ({ value: c.id, label: c.writable ? c.name : `${c.name} (lecture seule)`, disabled: !c.writable }))}
            disabled={readOnly}
          />
          <Input label="Lieu" value={location} onChange={(e) => setLocation(e.target.value)} disabled={readOnly} placeholder="Salle, adresse ou visio" />
          <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} minRows={3} maxRows={8} disabled={readOnly} />
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
        </form>
      </Modal>
      <ConfirmDialog
        open={confirming}
        title="Supprimer cet événement ?"
        message="Il sera supprimé de votre agenda Google. Cette action est définitive."
        confirmLabel="Supprimer"
        busy={busy}
        onConfirm={() => onDelete(draft)}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
