import { CalendarCheck2, CalendarPlus, ChevronDown, GripVertical } from 'lucide-react';
import { useState } from 'react';
import { setCardDragData } from './dragData';
import styles from './MyCardsTray.module.css';
import { routeHash } from '@/app/router';
import { DUE_TONE } from '@/features/views/dueTone';
import { dueStatus, formatDue } from '@/lib/dates';
import { useMyCards, useStore } from '@/store';
import type { Card } from '@/types';
import { Badge, IconButton, cx, useMediaQuery } from '@/ui';

function TrayCard({ card, onPlan, canPlan, canDrag }: { card: Card; onPlan: (card: Card) => void; canPlan: boolean; canDrag: boolean }) {
  const board = useStore((s) => s.boards[card.boardId]);
  const tone = DUE_TONE[dueStatus(card)];
  return (
    <li className={styles.item} draggable={canDrag} onDragStart={(e) => setCardDragData(e, card.id)}>
      {canDrag ? <GripVertical className={styles.grip} aria-hidden /> : null}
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
 * clavier et tactile). Les cartes du tableau, elles, ne se glissent pas vers le Planner (leur
 * glisser-déposer est celui du tableau) : on les planifie depuis ce plateau ou depuis la carte
 * (« Planifier dans l'agenda »). Au toucher, le glisser natif n'existe pas : l'indication le dit.
 */
export function MyCardsTray({ onPlan, canPlan }: { onPlan: (card: Card) => void; canPlan: boolean }) {
  const cards = useMyCards();
  const [open, setOpen] = useState(true);
  const pending = cards.filter((c) => !c.dueComplete);
  const coarse = useMediaQuery('(pointer: coarse)');
  const hint = !canPlan ? '' : coarse ? 'Touchez l’agenda d’une carte pour la planifier' : 'Glissez une carte sur un créneau';
  return (
    <section className={styles.tray} aria-label="Mes cartes">
      <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className={styles.toggleTitle}>Mes cartes</span>
        <span className={styles.count}>{pending.length}</span>
        <span className={styles.hint}>{hint}</span>
        <ChevronDown className={cx(styles.chevron, open && styles.chevronOpen)} aria-hidden />
      </button>
      {open ? (
        pending.length ? (
          <ul className={styles.list}>
            {pending.map((card) => (
              <TrayCard key={card.id} card={card} onPlan={onPlan} canPlan={canPlan} canDrag={canPlan && !coarse} />
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>Aucune carte ne vous est assignée. Ajoutez-vous comme membre d’une carte pour la planifier ici.</p>
        )
      ) : null}
    </section>
  );
}
