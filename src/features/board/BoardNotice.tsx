import { ArchiveRestore, Eye, Lock } from 'lucide-react';
import styles from './BoardPage.module.css';
import { usePerms } from './usePerms';
import { actions, useCan, useMyRole, useReadOnly } from '@/store';
import type { Board } from '@/types';
import { Button } from '@/ui';

/** Bandeau sous l'en-tête : tableau fermé, observateur ou page en lecture seule. */
export function BoardNotice({ board }: { board: Board }) {
  const { admin } = usePerms(board.id);
  const role = useMyRole(board.id);
  const readOnly = useReadOnly();
  const canComment = useCan(board.id, 'comment');

  if (board.closed) {
    return (
      <div className={styles.notice} role="status">
        <ArchiveRestore aria-hidden />
        <span className={styles.noticeText}>Ce tableau est fermé : il est en lecture seule.</span>
        {admin ? (
          <Button size="sm" variant="glass" onClick={() => actions.reopenBoard(board.id)}>
            Rouvrir le tableau
          </Button>
        ) : null}
      </div>
    );
  }
  if (readOnly) {
    return (
      <div className={styles.notice} role="status">
        <Lock aria-hidden />
        <span className={styles.noticeText}>Lecture seule : vous ne pouvez pas modifier les données de cette page.</span>
      </div>
    );
  }
  if (role === 'observer' || (!role && !canComment)) {
    return (
      <div className={styles.notice} role="status">
        <Eye aria-hidden />
        <span className={styles.noticeText}>
          {role === 'observer' ? 'Vous observez ce tableau : vous pouvez lire, commenter et suivre les cartes.' : 'Vous consultez ce tableau sans en être membre.'}
        </span>
      </div>
    );
  }
  return null;
}
