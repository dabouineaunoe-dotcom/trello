import { Archive, CheckCircle2, Clock, Lock, StickyNote } from 'lucide-react';
import styles from './CheckItemCard.module.css';
import { labelColorName } from '@/lib/colors';
import { dueStatus, formatDue, formatFull } from '@/lib/dates';
import { cardHash, textAroundCardLink } from '@/lib/links';
import { useBoard, useCard, useList } from '@/store';
import type { CheckItem } from '@/types';
import { Badge, cx, LabelChip, type BadgeTone } from '@/ui';

const TONE: Record<string, BadgeTone> = { overdue: 'danger', soon: 'warning', complete: 'success' };

/**
 * Élément de checklist qui représente une carte (comme Trello) : vignette compacte de la carte
 * liée — étiquettes en pastilles, titre, tableau · liste, échéance, terminée / archivée. Clic =
 * ouvrir la carte. Carte supprimée ou tableau privé : « Carte inaccessible », sans autre détail.
 */
export function CheckItemCard({ item }: { item: CheckItem & { cardId: string } }) {
  const card = useCard(item.cardId);
  const board = useBoard(card?.boardId);
  const list = useList(card?.listId);
  const caption = textAroundCardLink(item.text, item.cardId);
  const captionNode = caption ? <span className={styles.caption}>{caption}</span> : null;

  if (!card || !board) {
    return (
      <span className={styles.wrap}>
        <span className={styles.missing}>
          <Lock aria-hidden />
          Carte inaccessible
        </span>
        {captionNode}
      </span>
    );
  }

  const labels = board.labels.filter((l) => card.labelIds.includes(l.id));
  const status = dueStatus(card);
  return (
    <span className={styles.wrap}>
      <a className={cx(styles.card, item.done && styles.cardDone)} href={cardHash(card.id)} aria-label={`Ouvrir la carte ${card.title}`}>
        <StickyNote className={styles.icon} aria-hidden />
        <span className={styles.body}>
          {labels.length > 0 ? (
            <span className={styles.labels}>
              {labels.slice(0, 6).map((l) => (
                <LabelChip key={l.id} variant="pill" color={l.color} shade={l.shade} name={l.name} colorName={labelColorName(l.color, l.shade)} />
              ))}
            </span>
          ) : null}
          <span className={styles.title}>{card.title}</span>
          <span className={styles.meta}>
            <span className={styles.where}>
              {board.title} · {list?.title ?? '—'}
            </span>
            {card.due ? (
              <Badge size="sm" tone={TONE[status] ?? 'neutral'} variant={TONE[status] ? 'soft' : 'plain'} icon={<Clock />} title={`Échéance : ${formatFull(card.due)}`}>
                {formatDue(card.due)}
                {card.dueComplete ? <span className="visually-hidden"> (terminée)</span> : null}
              </Badge>
            ) : null}
            {card.dueComplete && !card.due ? (
              <Badge size="sm" tone="success" icon={<CheckCircle2 />}>
                Terminée
              </Badge>
            ) : null}
            {card.archived ? (
              <Badge size="sm" tone="neutral" icon={<Archive />}>
                Archivée
              </Badge>
            ) : null}
          </span>
        </span>
      </a>
      {captionNode}
    </span>
  );
}
