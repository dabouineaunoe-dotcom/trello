import { ChevronDown, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import styles from './HomePage.module.css';
import { stillBackgroundCss } from '@/features/backgrounds';
import { actions, can } from '@/store';
import type { Board } from '@/types';
import { Button, ConfirmDialog, IconButton, cx } from '@/ui';

/** « Tableaux fermés » : repliable ; rouvrir ou supprimer définitivement (admin, confirmation). */
export function ClosedBoards({ boards }: { boards: readonly Board[] }) {
  const [open, setOpen] = useState(false);
  const [doomed, setDoomed] = useState<Board | null>(null);
  return (
    <section className={styles.section} aria-labelledby="closed-title">
      <h2 id="closed-title" className={styles.sectionTitle}>
        <button type="button" className={styles.disclosure} aria-expanded={open} aria-controls="closed-list" onClick={() => setOpen(!open)}>
          <ChevronDown className={cx(styles.chevron, open && styles.chevronOpen)} aria-hidden />
          Tableaux fermés
          <span className={styles.sectionCount}>{boards.length}</span>
        </button>
      </h2>
      {open ? (
        <ul id="closed-list" className={styles.closedList}>
          {boards.map((board) => {
            const admin = can(board.id, 'board.admin');
            return (
              <li key={board.id} className={styles.closedItem}>
                <span className={styles.closedSwatch} style={{ background: stillBackgroundCss(board.background) }} aria-hidden />
                <span className={styles.closedTitle}>{board.title}</span>
                {admin ? (
                  <>
                    <Button size="sm" variant="secondary" iconLeft={<RotateCcw />} onClick={() => actions.reopenBoard(board.id)}>
                      Rouvrir
                    </Button>
                    <IconButton size="sm" icon={<Trash2 />} label={`Supprimer définitivement « ${board.title} »`} onClick={() => setDoomed(board)} />
                  </>
                ) : (
                  <span className={styles.closedHint}>Seul un administrateur peut le rouvrir.</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      <ConfirmDialog
        open={doomed !== null}
        tone="danger"
        title={`Supprimer « ${doomed?.title ?? ''} » ?`}
        message="Le tableau, ses listes, ses cartes, ses pièces jointes et son activité seront supprimés pour tous ses membres."
        confirmLabel="Supprimer définitivement"
        onCancel={() => setDoomed(null)}
        onConfirm={() => {
          if (doomed) actions.deleteBoard(doomed.id);
          setDoomed(null);
        }}
      />
    </section>
  );
}
