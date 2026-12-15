import { format, isSameDay } from 'date-fns';
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { DayColumn } from './DayColumn';
import { HOUR_PX, allDayOn } from './plannerModel';
import styles from './TimeGrid.module.css';
import { LOCALE } from '@/lib/dates';
import type { CalendarEvent } from '@/platform';
import { cx } from '@/ui';

export interface TimeGridProps {
  days: Date[];
  events: readonly CalendarEvent[];
  colorOf: (calendarId: string) => string;
  canCreate: boolean;
  onCreate: (start: Date, end: Date, allDay?: boolean) => void;
  onOpen: (event: CalendarEvent) => void;
  onDropCard: (cardId: string, start: Date) => void;
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);

/** Agenda en grille horaire (jour / 3 jours / semaine) avec rangée « journée entière ». */
export function TimeGrid({ days, events, colorOf, canCreate, onCreate, onOpen, onDropCard }: TimeGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstKey = days[0]?.toDateString();
  const hasAllDay = days.some((d) => allDayOn(events, d).length > 0);

  // À l'ouverture et à chaque changement de période : se placer sur l'heure utile.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const now = new Date();
    const hour = days.some((d) => isSameDay(d, now)) ? Math.max(0, now.getHours() - 1) : 7.5;
    el.scrollTop = hour * HOUR_PX;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement quand la période change
  }, [firstKey, days.length]);

  const columns = { ['--days' as string]: String(days.length) } as CSSProperties;
  return (
    <div className={cx(styles.grid, days.length >= 7 && styles.wide)} style={columns}>
      <div ref={scrollRef} className={styles.scroller}>
        <div className={styles.head}>
          <span className={styles.gutterHead} aria-hidden />
          {days.map((day) => {
            const today = isSameDay(day, new Date());
            return (
              <div key={day.toISOString()} className={cx(styles.dayHead, today && styles.dayHeadToday)}>
                <span className={styles.dayName}>{format(day, days.length === 1 ? 'EEEE' : 'EEE', { locale: LOCALE })}</span>
                <span className={styles.dayNum}>{format(day, 'd')}</span>
              </div>
            );
          })}
          {hasAllDay ? (
            <>
              <span className={styles.allDayLabel}>Jour</span>
              {days.map((day) => (
                <div key={`ad-${day.toISOString()}`} className={styles.allDayCell}>
                  {allDayOn(events, day).map((event) => (
                    <button
                      key={`${event.calendarId}:${event.id}`}
                      type="button"
                      className={styles.allDayEvent}
                      style={{ ['--event-color' as string]: colorOf(event.calendarId) }}
                      onClick={() => onOpen(event)}
                      title={event.title}
                    >
                      {event.title}
                    </button>
                  ))}
                </div>
              ))}
            </>
          ) : null}
        </div>
        <div className={styles.body}>
          <div className={styles.gutter} aria-hidden>
            {HOURS.map((h) => (
              <span key={h} className={styles.hour} style={{ top: h * HOUR_PX }}>
                {h === 0 ? '' : `${String(h).padStart(2, '0')}:00`}
              </span>
            ))}
          </div>
          {days.map((day) => (
            <DayColumn
              key={day.toISOString()}
              day={day}
              events={events}
              colorOf={colorOf}
              canCreate={canCreate}
              onCreate={onCreate}
              onOpen={onOpen}
              onDropCard={onDropCard}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
