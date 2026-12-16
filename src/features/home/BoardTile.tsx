import { Star } from 'lucide-react';
import { createElement } from 'react';
import styles from './BoardTile.module.css';
import { routeHash } from '@/app/router';
import { VISIBILITY } from '@/features/board/header/visibility';
import { stillBackgroundCss } from '@/features/backgrounds';
import { actions, useIsStarred } from '@/store';
import type { Board } from '@/types';
import { cx } from '@/ui';

/** Tuile d'un tableau : fond, titre, visibilité ; étoile au survol (toujours visible si favori). */
export function BoardTile({ board }: { board: Board }) {
  const starred = useIsStarred(board.id);
  const vis = VISIBILITY[board.visibility];
  return (
    <li className={styles.item}>
      <a href={routeHash({ name: 'board', boardId: board.id })} className={styles.tile} style={{ background: stillBackgroundCss(board.background) }}>
        <span className={styles.title}>{board.title}</span>
        <span className={styles.meta}>
          {createElement(vis.icon, { 'aria-hidden': true })}
          {vis.label}
        </span>
      </a>
      <button
        type="button"
        className={cx(styles.star, starred && styles.starred)}
        aria-pressed={starred}
        aria-label={starred ? `Retirer « ${board.title} » des favoris` : `Ajouter « ${board.title} » aux favoris`}
        onClick={() => actions.toggleStar(board.id)}
      >
        <Star aria-hidden />
      </button>
    </li>
  );
}
