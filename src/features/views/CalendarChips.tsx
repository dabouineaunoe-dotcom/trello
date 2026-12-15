import { useDraggable } from '@dnd-kit/core';
import { Check } from 'lucide-react';
import styles from './CalendarView.module.css';
import { swallowClickAfterDrag } from './dragGuard';
import { routeHash } from '@/app/router';
import { formatFull, formatTime, parseDate } from '@/lib/dates';
import type { CalendarEvent } from '@/platform';
import type { Card, Label } from '@/types';
import { LABEL_COLORS } from '@/types';
import { cx } from '@/ui';

const COLORS = new Set<string>(LABEL_COLORS);
/** Couleur de la première étiquette, en filet à gauche de la pastille. */
const accentStyle = (label: Label | undefined) =>
  label && COLORS.has(label.color) ? ({ ['--chip-accent' as string]: `var(--label-${label.color}-base)` } as const) : undefined;

const timeOf = (iso: string | undefined): string => {
  const d = parseDate(iso);
  return d && (d.getHours() !== 0 || d.getMinutes() !== 0) ? formatTime(d) : '';
};

export interface CardChipProps {
  card: Card;
  label?: Label;
  draggable: boolean;
  /** Rendu dans le calque de glisser (sans écouteurs). */
  overlay?: boolean;
}

/** Carte posée sur son échéance : lien vers la carte, glissable vers un autre jour. */
export function CardChip({ card, label, draggable, overlay }: CardChipProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `card:${card.id}`, data: { cardId: card.id }, disabled: !draggable || overlay });
  const { role: _role, ...dragAttributes } = attributes;
  const time = timeOf(card.due);
  const late = !card.dueComplete && card.due !== undefined && card.due < new Date().toISOString();
  return (
    <a
      ref={overlay ? undefined : setNodeRef}
      href={routeHash({ name: 'card', cardId: card.id })}
      className={cx(styles.chip, card.dueComplete && styles.chipDone, late && styles.chipLate, isDragging && styles.chipGhost, overlay && styles.chipOverlay)}
      style={accentStyle(label)}
      title={card.due ? `${card.title} — ${formatFull(card.due)}` : card.title}
      onClickCapture={swallowClickAfterDrag}
      {...(draggable && !overlay ? { ...dragAttributes, ...listeners, 'aria-roledescription': 'carte déplaçable' } : {})}
    >
      <span className={cx(styles.chipStripe, label && styles.chipStripeColored)} aria-hidden />
      {card.dueComplete ? <Check className={styles.chipCheck} aria-label="Terminée" /> : null}
      {time ? <span className={styles.chipTime}>{time}</span> : null}
      <span className={styles.chipTitle}>{card.title}</span>
      {late ? <span className={styles.srOnly}> (en retard)</span> : null}
    </a>
  );
}

/** Événement de l'agenda Google superposé (lecture seule, texte uniquement). */
export function EventChip({ event, color }: { event: CalendarEvent; color: string }) {
  const time = event.allDay ? '' : formatTime(event.start);
  return (
    <span className={cx(styles.event, event.allDay && styles.eventAllDay)} style={{ ['--event-color' as string]: color }} title={`${event.title}${event.location ? ` — ${event.location}` : ''}`}>
      <span className={styles.eventDot} aria-hidden />
      {time ? <span className={styles.chipTime}>{time}</span> : null}
      <span className={styles.chipTitle}>{event.title}</span>
      <span className={styles.srOnly}> (agenda)</span>
    </span>
  );
}
