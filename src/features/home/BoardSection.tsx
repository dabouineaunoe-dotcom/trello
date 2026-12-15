import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { BoardTile } from './BoardTile';
import styles from './HomePage.module.css';
import { appUi } from '@/app/uiStore';
import type { Board } from '@/types';

export interface BoardSectionProps {
  id: string;
  title: string;
  icon: ReactNode;
  boards: readonly Board[];
  /** Ajoute la tuile « Créer un tableau » en fin de grille. */
  withCreate?: boolean;
  canCreate?: boolean;
}

/** Section de l'accueil : titre avec icône, grille de tuiles. */
export function BoardSection({ id, title, icon, boards, withCreate = false, canCreate = false }: BoardSectionProps) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.sectionTitle}>
        <span className={styles.sectionIcon} aria-hidden>
          {icon}
        </span>
        {title}
        <span className={styles.sectionCount}>{boards.length}</span>
      </h2>
      <ul className={styles.grid}>
        {boards.map((board) => (
          <BoardTile key={board.id} board={board} />
        ))}
        {withCreate && canCreate ? (
          <li>
            <button type="button" className={styles.newTile} onClick={appUi.openCreateBoard}>
              <Plus aria-hidden />
              Créer un tableau
            </button>
          </li>
        ) : null}
      </ul>
    </section>
  );
}
