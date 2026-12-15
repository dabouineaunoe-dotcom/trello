import { isLabelColor } from '@/lib/colors';
import type { CSSProperties } from 'react';
import { useListCollapsed } from '@/store';
import styles from './ListColumn.module.css';
import { CardTile } from '../card/CardTile';
import type { Board, Card, List } from '@/types';
import { cx } from '@/ui';

/** Liste « en main » pendant un glisser (DragOverlay) : inclinée, soulevée, sans interaction. */
export function ListPreview({ list, board, cards }: { list: List; board: Board; cards: readonly Card[] }) {
  const accent = list.color && isLabelColor(list.color) ? list.color : null;
  const style = accent ? ({ '--list-accent': `var(--label-${accent}-base)` } as CSSProperties) : undefined;
  const collapsed = useListCollapsed(list.id);
  if (collapsed) {
    return (
      <div className={cx(styles.list, styles.collapsed, styles.overlay, accent && styles.colored)} style={style} data-surface="solid" aria-hidden>
        <h2 className={styles.verticalTitle}>{list.title}</h2>
      </div>
    );
  }
  return (
    <div className={cx(styles.list, styles.overlay, accent && styles.colored)} style={style} data-surface="solid" aria-hidden>
      <div className={styles.header}>
        <span className={cx(styles.title, styles.previewTitle)}>{list.title}</span>
        <span className={styles.count}>{cards.length}</span>
      </div>
      <div className={styles.cards}>
        {cards.slice(0, 8).map((card) => (
          <CardTile key={card.id} card={card} board={board} canEdit={false} mode="still" />
        ))}
      </div>
    </div>
  );
}
