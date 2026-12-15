import { lazy, Suspense, useEffect } from 'react';
import { BoardCanvas } from './BoardCanvas';
import { BoardNotice } from './BoardNotice';
import styles from './BoardPage.module.css';
import { boardUi, useBoardUi } from './boardUi';
import { QuickEdit } from './card/QuickEdit';
import { BoardHeader } from './header/BoardHeader';
import { useBoardShortcuts } from './useBoardShortcuts';
import { useBoard, useBoardView } from '@/store';
import { Spinner } from '@/ui';

// Vues secondaires et menu du tableau : chargés à la demande (découpage du paquet).
const TableView = lazy(() => import('@/features/views/TableView').then((m) => ({ default: m.TableView })));
const CalendarView = lazy(() => import('@/features/views/CalendarView').then((m) => ({ default: m.CalendarView })));
const BoardMenu = lazy(() => import('./menu/BoardMenu').then((m) => ({ default: m.BoardMenu })));

/**
 * Page d'un tableau : en-tête, vue choisie (Tableau · Table · Calendrier), édition rapide et menu.
 * Le fond est peint par l'AppShell : cette page reste transparente (DESIGN § 5).
 */
export function BoardPage({ boardId }: { boardId: string }) {
  const board = useBoard(boardId);
  const view = useBoardView(boardId);
  const menuOpen = useBoardUi((s) => s.menuOpen);
  useBoardShortcuts(boardId, view, board?.closed ?? false);
  useEffect(() => () => boardUi.reset(), [boardId]);
  // Changer de vue referme le menu latéral, l'édition rapide et le filtre.
  useEffect(() => {
    boardUi.closeMenu();
    boardUi.closeQuickEdit();
  }, [view]);
  if (!board) return null;

  return (
    <div className={styles.page}>
      <BoardHeader board={board} />
      <BoardNotice board={board} />
      <div className={styles.view} role="tabpanel" id={`vue-${board.id}-panel-${view}`} aria-labelledby={`vue-${board.id}-tab-${view}`}>
        {view === 'board' ? <BoardCanvas board={board} /> : null}
        {view !== 'board' ? (
          <Suspense fallback={<Spinner />}>
            {view === 'table' ? <TableView boardId={board.id} /> : <CalendarView boardId={board.id} />}
          </Suspense>
        ) : null}
      </div>
      <QuickEdit boardId={board.id} />
      {menuOpen ? (
        <Suspense fallback={null}>
          <BoardMenu board={board} />
        </Suspense>
      ) : null}
    </div>
  );
}
