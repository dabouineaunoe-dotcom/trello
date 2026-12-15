import { format, isSameDay } from 'date-fns';
import { StickyNote } from 'lucide-react';
import { useEffect, useMemo, useState, type DragEvent, type PointerEvent } from 'react';
import { draggedCardId } from './dragData';
import { HOUR_PX, atMinute, layoutDay, minuteOfDay, snap } from './plannerModel';
import styles from './TimeGrid.module.css';
import { formatTime, LOCALE } from '@/lib/dates';
import type { CalendarEvent } from '@/platform';
import { cx } from '@/ui';

export interface DayColumnProps {
  day: Date;
  events: readonly CalendarEvent[];
  colorOf: (calendarId: string) => string;
  canCreate: boolean;
  onCreate: (start: Date, end: Date) => void;
  onOpen: (event: CalendarEvent) => void;
  onDropCard: (cardId: string, start: Date) => void;
}

const toMinutes = (px: number) => (px / HOUR_PX) * 60;

/** Colonne d'un jour : clic ou glisser = nouveau créneau, dépôt d'une carte, événements placés. */
export function DayColumn({ day, events, colorOf, canCreate, onCreate, onOpen, onDropCard }: DayColumnProps) {
  const [selection, setSelection] = useState<{ from: number; to: number } | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  const placed = useMemo(() => layoutDay(events, day), [events, day]);
  const today = isSameDay(day, now);

  useEffect(() => {
    if (!today) return undefined;
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, [today]);

  const minuteAt = (clientY: number, el: HTMLElement) => snap(toMinutes(clientY - el.getBoundingClientRect().top));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!canCreate || e.button !== 0 || e.target !== e.currentTarget) return;
    const m = minuteAt(e.clientY, e.currentTarget);
    setSelection({ from: m, to: m });
    if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (selection && e.pointerType === 'mouse') setSelection({ ...selection, to: minuteAt(e.clientY, e.currentTarget) });
  };
  const onPointerUp = () => {
    if (!selection) return;
    let from = Math.min(selection.from, selection.to);
    let to = Math.max(selection.from, selection.to);
    if (to - from < 15) {
      from = Math.min(Math.floor(from / 30) * 30, 23 * 60);
      to = from + 60;
    }
    setSelection(null);
    onCreate(atMinute(day, from), atMinute(day, to));
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!canCreate || !(e.dataTransfer.types.includes('text/uri-list') || e.dataTransfer.types.includes('text/plain'))) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDropAt(Math.min(snap(toMinutes(e.clientY - e.currentTarget.getBoundingClientRect().top), 15), 23 * 60));
  };
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    const cardId = draggedCardId(e);
    const minute = dropAt;
    setDropAt(null);
    if (!cardId || minute === null) return;
    e.preventDefault();
    onDropCard(cardId, atMinute(day, minute));
  };

  const label = format(day, 'EEEE d MMMM', { locale: LOCALE });
  return (
    <div
      className={cx(styles.column, today && styles.columnToday, canCreate && styles.creatable)}
      role="group"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setSelection(null)}
      onDragOver={onDragOver}
      onDragLeave={() => setDropAt(null)}
      onDrop={onDrop}
    >
      {selection ? (
        <div
          className={styles.selection}
          style={{ top: (Math.min(selection.from, selection.to) * HOUR_PX) / 60, height: Math.max(HOUR_PX / 4, (Math.abs(selection.to - selection.from) * HOUR_PX) / 60) }}
          aria-hidden
        />
      ) : null}
      {dropAt !== null ? (
        <div className={styles.dropSlot} style={{ top: (dropAt * HOUR_PX) / 60, height: HOUR_PX }} aria-hidden>
          {`${String(Math.floor(dropAt / 60)).padStart(2, '0')}:${String(dropAt % 60).padStart(2, '0')}`}
        </div>
      ) : null}
      {placed.map(({ event, top, height, column, columns }) => (
        <button
          key={`${event.calendarId}:${event.id}`}
          type="button"
          className={cx(styles.event, height < 40 && styles.eventShort, event.cardId && styles.eventCard)}
          style={{
            top: (top * HOUR_PX) / 60,
            height: (height * HOUR_PX) / 60 - 2,
            left: `calc(${(column / columns) * 100}% + 2px)`,
            width: `calc(${100 / columns}% - 4px)`,
            ['--event-color' as string]: colorOf(event.calendarId),
          }}
          onClick={() => onOpen(event)}
          aria-label={`${event.title}, ${formatTime(event.start)} – ${formatTime(event.end)}${event.location ? `, ${event.location}` : ''}`}
        >
          <span className={styles.eventTitle}>
            {event.cardId ? <StickyNote aria-hidden className={styles.eventIcon} /> : null}
            {event.title}
          </span>
          <span className={styles.eventTime}>
            {formatTime(event.start)} – {formatTime(event.end)}
            {event.location ? ` · ${event.location}` : ''}
          </span>
        </button>
      ))}
      {today ? <div className={styles.now} style={{ top: (minuteOfDay(now) * HOUR_PX) / 60 }} aria-hidden /> : null}
    </div>
  );
}
