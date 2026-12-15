import { useEffect } from 'react';
import { BoardCanvas } from './BoardCanvas';
import { BoardNotice } from './BoardNotice';
import styles from './BoardPage.module.css';
import { boardUi } from './boardUi';
import { QuickEdit } from './card/QuickEdit';
import { BoardHeader } from './header/BoardHeader';
import { BoardMenu } from './menu/BoardMenu';
import { useBoardShortcuts } from './useBoardShortcuts';
import { CalendarView } from '@/features/views/CalendarView';
import { TableView } from '@/features/views/TableView';
import { useBoard, useBoardView } from '@/store';

/**
 * Page d'un tableau : en-tête, vue choisie (Tableau · Table · Calendrier), édition rapide et menu.
 * Le fond est peint par l'AppShell : cette page reste transparente (DESIGN § 5).
 */
export function BoardPage({ boardId }: { boardId: string }) {
  const board = useBoard(boardId);
  const view = useBoardView(boardId);
  useBoardShortcuts(boardId, view, board?.closed ?? false);
  useEffect(() => () => boardUi.reset(), [boardId]);
  if (!board) return null;

  return (
    <div className={styles.page}>
      <BoardHeader board={board} />
      <BoardNotice board={board} />
      <div className={styles.view} role="tabpanel" id={`vue-${board.id}-panel-${view}`} aria-labelledby={`vue-${board.id}-tab-${view}`}>
        {view === 'board' ? <BoardCanvas board={board} /> : null}
        {view === 'table' ? <TableView boardId={board.id} /> : null}
        {view === 'calendar' ? <CalendarView boardId={board.id} /> : null}
      </div>
      <QuickEdit boardId={board.id} />
      <BoardMenu board={board} />
    </div>
  );
}
