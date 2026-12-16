import { Star } from 'lucide-react';
import styles from './BoardLinks.module.css';
import { routeHash } from '../router';
import { stillBackgroundCss } from '@/features/backgrounds';
import type { Board } from '@/types';
import { cx } from '@/ui';

export interface BoardLinksProps {
  boards: readonly Board[];
  /** Tableau affiché en ce moment (mis en évidence, `aria-current`). */
  activeId?: string;
  starredIds?: readonly string[];
  /** `chrome` : dans la barre latérale (hérite de ses couleurs) · `surface` : dans un popover. */
  tone?: 'chrome' | 'surface';
  onNavigate?: () => void;
}

/** Liste de liens vers des tableaux, avec vignette du fond. */
export function BoardLinks({ boards, activeId, starredIds = [], tone = 'surface', onNavigate }: BoardLinksProps) {
  return (
    <ul className={cx(styles.list, tone === 'chrome' && styles.chrome)}>
      {boards.map((board) => (
        <li key={board.id}>
          <a
            href={routeHash({ name: 'board', boardId: board.id })}
            className={styles.link}
            aria-current={board.id === activeId ? 'page' : undefined}
            onClick={onNavigate}
          >
            <span className={styles.thumb} style={{ background: stillBackgroundCss(board.background) }} aria-hidden />
            <span className={styles.title}>{board.title}</span>
            {starredIds.includes(board.id) ? <Star className={styles.star} aria-label="Favori" /> : null}
          </a>
        </li>
      ))}
    </ul>
  );
}
