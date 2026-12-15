import { CalendarCheck2, CalendarPlus, ChevronDown, GripVertical } from 'lucide-react';
import { useState } from 'react';
import { setCardDragData } from './dragData';
import styles from './MyCardsTray.module.css';
import { routeHash } from '@/app/router';
import { DUE_TONE } from '@/features/views/dueTone';
import { dueStatus, formatDue } from '@/lib/dates';
import { useMyCards, useStore } from '@/store';
import type { Card } from '@/types';
import { Badge, IconButton, cx } from '@/ui';

function TrayCard({ card, onPlan, canPlan }: { card: Card; onPlan: (card: Card) => void; canPlan: boolean }) {
  const board = useStore((s) => s.boards[card.boardId]);
  const tone = DUE_TONE[dueStatus(card)];
  return (
    <li className={styles.item} draggable={canPlan} onDragStart={(e) => setCardDragData(e, card.id)}>
      {canPlan ? <GripVertical className={styles.grip} aria-hidden /> : null}
      <a className={styles.text} href={routeHash({ name: 'card', cardId: card.id })} draggable={false}>
        <span className={styles.title}>{card.title}</span>
        <span className={styles.meta}>
          {board?.title ?? 'Tableau'}
          {card.calendarEventId ? (
            <span className={styles.planned}>
              <CalendarCheck2 aria-hidden /> planifiée
            </span>
          ) : null}
        </span>
      </a>
      {card.due ? (
        <Badge size="sm" tone={tone ?? 'neutral'} variant={tone ? 'soft' : 'plain'} className={styles.badge}>
          {formatDue(card.due)}
        </Badge>
      ) : null}
      {canPlan ? <IconButton size="sm" label={`Planifier « ${card.title} »`} icon={<CalendarPlus />} onClick={() => onPlan(card)} /> : null}
    </li>
  );
}

/**
 * « Mes cartes » : cartes assignées, à glisser sur un créneau (ou bouton « Planifier », équivalent
 * clavier et tactile). Les cartes du tableau, qui sont des liens, se déposent aussi sur la grille.
 */
export function MyCardsTray({ onPlan, canPlan }: { onPlan: (card: Card) => void; canPlan: boolean }) {
  const cards = useMyCards();
  const [open, setOpen] = useState(true);
  const pending = cards.filter((c) => !c.dueComplete);
  return (
    <section className={styles.tray} aria-label="Mes cartes">
      <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className={styles.toggleTitle}>Mes cartes</span>
        <span className={styles.count}>{pending.length}</span>
        <span className={styles.hint}>{canPlan ? 'Glissez une carte sur un créneau' : ''}</span>
        <ChevronDown className={cx(styles.chevron, open && styles.chevronOpen)} aria-hidden />
      </button>
      {open ? (
        pending.length ? (
          <ul className={styles.list}>
            {pending.map((card) => (
              <TrayCard key={card.id} card={card} onPlan={onPlan} canPlan={canPlan} />
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>Aucune carte ne vous est assignée. Ajoutez-vous comme membre d’une carte pour la planifier ici.</p>
        )
      ) : null}
    </section>
  );
}
