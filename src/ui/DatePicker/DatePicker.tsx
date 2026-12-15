import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isWithinInterval,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { fr } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import styles from './DatePicker.module.css';
import { IconButton } from '../Button/IconButton';
import { cx } from '../utils/cx';

const WEEK = { locale: fr, weekStartsOn: 1 } as const;

export interface DatePickerProps {
  /** Date choisie (avec son heure si `withTime`), ou `null`. */
  value: Date | null;
  /** Reçoit la nouvelle date. Le jour change en conservant l'heure courante. */
  onChange: (date: Date) => void;
  /** Affiche le champ « Heure » sous la grille. */
  withTime?: boolean;
  /** Heure appliquée à un premier choix quand `value` est `null` (défaut `12:00`). */
  defaultTime?: string;
  /** Autre borne d'une période (date de début) : les jours entre les deux sont surlignés. */
  rangeStart?: Date | null;
  /** Jours antérieurs non sélectionnables. */
  min?: Date;
  /** Jours postérieurs non sélectionnables. */
  max?: Date;
  /** Nom accessible de la grille (défaut « Calendrier »). */
  ariaLabel?: string;
  className?: string;
}

function withTimeOf(day: Date, source: Date | null, fallback: string): Date {
  const next = new Date(day);
  if (source) next.setHours(source.getHours(), source.getMinutes(), 0, 0);
  else {
    const [h = '12', m = '0'] = fallback.split(':');
    next.setHours(Number(h) || 0, Number(m) || 0, 0, 0);
  }
  return next;
}

/**
 * Calendrier mensuel maison (locale française, semaine commençant le lundi).
 * Clavier dans la grille : ← → ↑ ↓ jour / semaine, Début / Fin bornes de la semaine,
 * Page préc. / suiv. mois, Entrée ou Espace pour choisir.
 * Se pose tel quel dans un `Popover` (largeur 304 px) ou une feuille basse.
 */
export function DatePicker({ value, onChange, withTime = false, defaultTime = '12:00', rangeStart, min, max, ariaLabel = 'Calendrier', className }: DatePickerProps) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [cursor, setCursor] = useState<Date>(() => startOfDay(value ?? today));
  const gridRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);

  // Si la valeur change de l'extérieur, la grille suit.
  const valueKey = value ? startOfDay(value).getTime() : null;
  useEffect(() => {
    if (valueKey !== null) setCursor(new Date(valueKey));
  }, [valueKey]);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
  }, [cursor]);

  const month = startOfMonth(cursor);
  const days = useMemo(
    () => eachDayOfInterval({ start: startOfWeek(startOfMonth(cursor), WEEK), end: endOfWeek(endOfMonth(cursor), WEEK) }),
    [cursor],
  );
  const weekdays = days.slice(0, 7);
  const isDisabled = (d: Date) => (min ? d < startOfDay(min) : false) || (max ? d > startOfDay(max) : false);
  const inRange = (d: Date) => {
    if (!rangeStart || !value) return false;
    const a = startOfDay(rangeStart);
    const b = startOfDay(value);
    return a <= b ? isWithinInterval(d, { start: a, end: b }) : isWithinInterval(d, { start: b, end: a });
  };

  const select = (day: Date) => {
    if (isDisabled(day)) return;
    setCursor(day);
    onChange(withTime ? withTimeOf(day, value, defaultTime) : withTimeOf(day, value, '00:00'));
  };

  const go = (next: Date) => {
    moveFocus.current = true;
    setCursor(startOfDay(next));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = event.key;
    let next: Date | null = null;
    if (key === 'ArrowLeft') next = addDays(cursor, -1);
    else if (key === 'ArrowRight') next = addDays(cursor, 1);
    else if (key === 'ArrowUp') next = addDays(cursor, -7);
    else if (key === 'ArrowDown') next = addDays(cursor, 7);
    else if (key === 'Home') next = startOfWeek(cursor, WEEK);
    else if (key === 'End') next = startOfDay(endOfWeek(cursor, WEEK));
    else if (key === 'PageUp') next = addMonths(cursor, -1);
    else if (key === 'PageDown') next = addMonths(cursor, 1);
    if (!next) return;
    event.preventDefault();
    go(next);
  };

  const title = format(month, 'LLLL yyyy', { locale: fr });

  return (
    <div className={cx(styles.picker, className)}>
      <div className={styles.header}>
        <IconButton size="sm" label="Mois précédent" icon={<ChevronLeft />} onClick={() => setCursor(addMonths(cursor, -1))} />
        <button type="button" className={styles.month} onClick={() => setCursor(today)} title="Revenir à aujourd’hui" aria-live="polite">
          {title}
        </button>
        <IconButton size="sm" label="Mois suivant" icon={<ChevronRight />} onClick={() => setCursor(addMonths(cursor, 1))} />
      </div>

      <div ref={gridRef} role="grid" aria-label={`${ariaLabel}, ${title}`} className={styles.grid} onKeyDown={onKeyDown}>
        <div role="row" className={styles.row}>
          {weekdays.map((d) => (
            <span key={d.getDay()} role="columnheader" className={styles.weekday} aria-label={format(d, 'EEEE', { locale: fr })}>
              {format(d, 'EEEEEE', { locale: fr })}
            </span>
          ))}
        </div>
        {Array.from({ length: days.length / 7 }, (_, w) => (
          <div key={w} role="row" className={styles.row}>
            {days.slice(w * 7, w * 7 + 7).map((day) => {
              const selected = value ? isSameDay(day, value) : false;
              const start = rangeStart ? isSameDay(day, rangeStart) : false;
              return (
                <span key={day.getTime()} role="gridcell" aria-selected={selected} className={cx(styles.cell, inRange(day) && styles.inRange)}>
                  <button
                    type="button"
                    tabIndex={isSameDay(day, cursor) ? 0 : -1}
                    disabled={isDisabled(day)}
                    aria-label={format(day, 'EEEE d MMMM yyyy', { locale: fr })}
                    aria-current={isSameDay(day, today) ? 'date' : undefined}
                    aria-pressed={selected}
                    className={cx(
                      styles.day,
                      !isSameMonth(day, month) && styles.outside,
                      isSameDay(day, today) && styles.today,
                      start && styles.rangeStart,
                      selected && styles.selected,
                    )}
                    onClick={() => select(day)}
                  >
                    {day.getDate()}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>

      {withTime ? <TimeField value={value} onChange={onChange} /> : null}
    </div>
  );
}


/** « 9 », « 9h30 », « 0930 », « 09:30 » → [9, 30] ; saisie invalide → null. */
function parseTime(text: string): [number, number] | null {
  const m = /^\s*(\d{1,2})\s*(?:[:hH.\s]\s*(\d{1,2})?|(\d{2}))?\s*$/.exec(text);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? m[3] ?? 0);
  return h <= 23 && min <= 59 ? [h, min] : null;
}

/** Heure sur 24 h, saisie libre validée à la sortie du champ ou avec Entrée. */
function TimeField({ value, onChange }: { value: Date | null; onChange: (date: Date) => void }) {
  const shown = value ? format(value, 'HH:mm') : '';
  const [draft, setDraft] = useState(shown);
  useEffect(() => setDraft(shown), [shown]);

  const commit = () => {
    const parsed = parseTime(draft);
    if (!value || !parsed) {
      setDraft(shown);
      return;
    }
    const next = new Date(value);
    next.setHours(parsed[0], parsed[1], 0, 0);
    if (next.getTime() !== value.getTime()) onChange(next);
    else setDraft(shown);
  };

  return (
    <label className={styles.time}>
      <span className={styles.timeLabel}>Heure</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={5}
        placeholder="hh:mm"
        className={styles.timeInput}
        value={draft}
        disabled={!value}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
      />
    </label>
  );
}
