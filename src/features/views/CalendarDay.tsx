import { useDroppable } from '@dnd-kit/core';
import { format, isSameDay } from 'date-fns';
import { Plus } from 'lucide-react';
import type { MouseEvent } from 'react';
import { CardChip, DaySummary, EventChip } from './CalendarChips';
import styles from './CalendarView.module.css';
import { dayKey } from './calendarModel';
import { LOCALE } from '@/lib/dates';
import type { CalendarEvent } from '@/platform';
import type { Card, Label } from '@/types';
import { Popover, cx, usePopover } from '@/ui';

export interface CalendarDayProps {
  day: Date;
  mode: 'month' | 'week';
  /** Jour hors du mois affiché (grille du mois). */
  outside?: boolean;
  cards: readonly Card[];
  events: readonly CalendarEvent[];
  labels: readonly Label[];
  colorOf: (calendarId: string) => string;
  editable: boolean;
  /** Nombre d'éléments visibles avant « +N » (mois). */
  limit: number;
  /** Mois < 640 px : points colorés + nombre à la place des pastilles (le détail s'ouvre en feuille). */
  compact?: boolean;
  onCreate: (day: Date, anchor: { x: number; y: number }) => void;
}

/** Case d'un jour : zone de dépôt des cartes, bouton d'ajout, pastilles, « +N de plus ». */
export function CalendarDay({ day, mode, outside, cards, events, labels, colorOf, editable, limit, compact = false, onCreate }: CalendarDayProps) {
  const key = dayKey(day);
  const { setNodeRef, isOver } = useDroppable({ id: key, data: { day: key }, disabled: !editable });
  const more = usePopover();
  const today = isSameDay(day, new Date());
  const full = format(day, 'EEEE d MMMM', { locale: LOCALE });
  const labelOf = (card: Card) => labels.find((l) => card.labelIds.includes(l.id));
  const total = cards.length + events.length;
  const visibleCards = compact ? [] : cards.slice(0, limit);
  const visibleEvents = compact ? [] : events.slice(0, Math.max(0, limit - visibleCards.length));
  const hidden = total - visibleCards.length - visibleEvents.length;
  const title = full.charAt(0).toUpperCase() + full.slice(1);

  const create = (event: MouseEvent<HTMLElement>, fromBackground: boolean) => {
    if (!editable) return;
    if (fromBackground && event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onCreate(day, fromBackground ? { x: event.clientX, y: event.clientY } : { x: rect.left, y: rect.bottom });
  };

  return (
    <div
      ref={setNodeRef}
      role="gridcell"
      aria-label={`${full}${total ? `, ${total} élément${total > 1 ? 's' : ''}` : ''}`}
      className={cx(styles.day, mode === 'week' && styles.dayWeek, outside && styles.outside, today && styles.today, isOver && styles.dropTarget)}
      onClick={(e) => create(e, true)}
    >
      <div className={styles.dayHead} onClick={(e) => create(e, true)}>
        {mode === 'week' ? <span className={styles.weekday}>{format(day, 'EEE', { locale: LOCALE })}</span> : null}
        <span className={styles.dayNumber} aria-hidden>
          {format(day, 'd')}
        </span>
        {editable ? (
          <button type="button" className={styles.addButton} aria-label={`Ajouter une carte le ${full}`} onClick={(e) => create(e, false)}>
            <Plus aria-hidden />
          </button>
        ) : null}
      </div>
      <div className={styles.items} onClick={(e) => create(e, true)}>
        {visibleCards.map((card) => (
          <CardChip key={card.id} card={card} {...(labelOf(card) ? { label: labelOf(card) } : {})} draggable={editable} />
        ))}
        {visibleEvents.map((event) => (
          <EventChip key={`${event.calendarId}:${event.id}`} event={event} color={colorOf(event.calendarId)} />
        ))}
        {hidden > 0 ? (
          <>
            {compact ? (
              <DaySummary {...more.triggerProps} cards={cards} events={events} labelOf={labelOf} colorOf={colorOf} title={title} />
            ) : (
              <button {...more.triggerProps} type="button" className={styles.more} aria-label={`Afficher les ${total} éléments du ${full}`}>
                +{hidden}
                <span className={styles.moreText}> de plus</span>
              </button>
            )}
            <Popover open={more.open} onClose={more.close} anchorRef={more.anchorRef} title={title} width={280}>
              <div className={styles.moreList}>
                {cards.map((card) => (
                  <CardChip key={card.id} card={card} {...(labelOf(card) ? { label: labelOf(card) } : {})} draggable={false} />
                ))}
                {events.map((event) => (
                  <EventChip key={`${event.calendarId}:${event.id}`} event={event} color={colorOf(event.calendarId)} />
                ))}
              </div>
            </Popover>
          </>
        ) : null}
      </div>
    </div>
  );
}
