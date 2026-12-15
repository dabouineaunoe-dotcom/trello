import { Clock, LayoutGrid, Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './LinkedThumb.module.css';
import { backgroundStyle } from '@/lib/backgrounds';
import { labelColorName } from '@/lib/colors';
import { dueStatus, formatDue } from '@/lib/dates';
import { boardHash, cardHash } from '@/lib/links';
import { useBoard, useBoardLists, useCard, useList } from '@/store';
import { Badge, LabelChip, labelVars, type BadgeTone } from '@/ui';

const TONE: Record<string, BadgeTone> = { overdue: 'danger', soon: 'warning', complete: 'success' };

/** Vignette introuvable (supprimée, ou tableau privé inaccessible). */
function Missing({ what, trailing }: { what: string; trailing?: ReactNode }) {
  return (
    <div className={styles.missing}>
      <Lock aria-hidden />
      <span>{what} introuvable ou inaccessible.</span>
      {trailing ? <div className={styles.trailing}>{trailing}</div> : null}
    </div>
  );
}

/** Vignette riche d'une carte liée : couverture, étiquettes, titre, tableau · liste, échéance. Clic = ouvrir. */
export function CardThumb({ cardId, trailing }: { cardId: string; trailing?: ReactNode }) {
  const card = useCard(cardId);
  const list = useList(card?.listId);
  const board = useBoard(card?.boardId);
  if (!card || !board) return <Missing what="Carte" trailing={trailing} />;
  const labels = board.labels.filter((l) => card.labelIds.includes(l.id));
  const status = dueStatus(card);
  return (
    <div className={styles.wrap}>
      <a className={styles.thumb} href={cardHash(card.id)} aria-label={`Ouvrir la carte ${card.title}`}>
        {card.cover?.kind === 'color' ? <span className={styles.coverBand} style={{ backgroundColor: labelVars(card.cover.value).backgroundColor }} aria-hidden /> : null}
        <span className={styles.body}>
          {labels.length > 0 ? (
            <span className={styles.labels}>
              {labels.slice(0, 4).map((l) => (
                <LabelChip key={l.id} color={l.color} shade={l.shade} name={l.name} colorName={labelColorName(l.color, l.shade)} size="sm" />
              ))}
            </span>
          ) : null}
          <span className={styles.title}>{card.title}</span>
          <span className={styles.meta}>
            <span className={styles.where}>
              {board.title} · {list?.title ?? '—'}
              {card.archived ? ' · archivée' : ''}
            </span>
            {card.due ? (
              <Badge size="sm" tone={TONE[status] ?? 'neutral'} variant={TONE[status] ? 'soft' : 'plain'} icon={<Clock />}>
                {formatDue(card.due)}
              </Badge>
            ) : null}
          </span>
        </span>
      </a>
      {trailing ? <div className={styles.trailing}>{trailing}</div> : null}
    </div>
  );
}

/** Vignette d'un tableau lié : fond, titre, nombre de listes. Clic = ouvrir le tableau. */
export function BoardThumb({ boardId, trailing }: { boardId: string; trailing?: ReactNode }) {
  const board = useBoard(boardId);
  const lists = useBoardLists(boardId);
  if (!board) return <Missing what="Tableau" trailing={trailing} />;
  return (
    <div className={styles.wrap}>
      <a className={styles.thumb} href={boardHash(board.id)} aria-label={`Ouvrir le tableau ${board.title}`}>
        <span className={styles.boardBg} style={backgroundStyle(board.background)} aria-hidden>
          <LayoutGrid />
        </span>
        <span className={styles.body}>
          <span className={styles.kind}>Tableau</span>
          <span className={styles.title}>{board.title}</span>
          <span className={styles.where}>
            {lists.length} liste{lists.length > 1 ? 's' : ''}
            {board.closed ? ' · fermé' : ''}
          </span>
        </span>
      </a>
      {trailing ? <div className={styles.trailing}>{trailing}</div> : null}
    </div>
  );
}
