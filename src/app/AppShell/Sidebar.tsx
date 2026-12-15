import { CalendarDays, LayoutGrid, Plus } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { BoardLinks } from './BoardLinks';
import styles from './Sidebar.module.css';
import type { Route } from '../router';
import { appUi } from '../uiStore';
import { selectCanCreateBoard, selectOpenBoards, selectStarredBoards, usePrefs, useStore } from '@/store';
import { Logo, cx } from '@/ui';
import { focusFirst, restoreFocus, trapTab } from '@/ui/utils/focus';
import { useLayer } from '@/ui/utils/useLayer';

interface SidebarNavProps {
  mainRoute: Route;
  activeBoardId?: string;
  plannerOpen: boolean;
  onNavigate?: () => void;
}

/** Contenu de la navigation latérale (partagé par la barre fixe et le tiroir). */
function SidebarNav({ mainRoute, activeBoardId, plannerOpen, onNavigate }: SidebarNavProps) {
  const open = useStore(selectOpenBoards);
  const starred = useStore(selectStarredBoards);
  const starredIds = usePrefs().starredBoardIds;
  const canCreate = useStore(selectCanCreateBoard);
  const others = open.filter((b) => !starredIds.includes(b.id));
  const links = { activeId: activeBoardId, tone: 'chrome' as const, onNavigate };

  return (
    <nav className={styles.nav} aria-label="Navigation principale">
      <ul className={styles.primary}>
        <li>
          <a href="#home" className={styles.item} aria-current={mainRoute.name === 'home' && !plannerOpen ? 'page' : undefined} onClick={onNavigate}>
            <LayoutGrid aria-hidden />
            Tableaux
          </a>
        </li>
        <li>
          <a href="#planner" className={styles.item} aria-current={plannerOpen ? 'page' : undefined} onClick={onNavigate}>
            <CalendarDays aria-hidden />
            Planner
          </a>
        </li>
      </ul>

      <div className={styles.scroll}>
        {starred.length > 0 ? (
          <section className={styles.section}>
            <h2 className={styles.heading}>Favoris</h2>
            <BoardLinks boards={starred} {...links} />
          </section>
        ) : null}
        <section className={styles.section}>
          <h2 className={styles.heading}>{starred.length > 0 ? 'Autres tableaux' : 'Vos tableaux'}</h2>
          {others.length > 0 ? (
            <BoardLinks boards={others} {...links} />
          ) : (
            <p className={styles.hint}>{open.length === 0 ? 'Aucun tableau pour l’instant.' : 'Tous vos tableaux sont en favoris.'}</p>
          )}
        </section>
      </div>

      <button type="button" className={styles.create} disabled={!canCreate} onClick={appUi.openCreateBoard}>
        <Plus aria-hidden />
        Créer un tableau
      </button>
    </nav>
  );
}

export interface SidebarProps extends SidebarNavProps {
  /** Barre latérale posée sur un fond de tableau (verre). */
  glass: boolean;
  /** Dépliée (≥ 1024 px). */
  open: boolean;
}

/** Barre latérale fixe (≥ 1024 px), repliable. */
export function Sidebar({ glass, open, ...nav }: SidebarProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.inert = !open;
  }, [open]);
  return (
    <aside ref={ref} className={cx(styles.sidebar, glass && styles.glass, !open && styles.collapsed)} data-surface={glass ? 'glass' : undefined}>
      <div className={styles.inner}>
        <SidebarNav {...nav} />
      </div>
    </aside>
  );
}

export interface NavDrawerProps extends SidebarNavProps {
  open: boolean;
  onClose: () => void;
}

/** Tiroir de navigation (< 1024 px) : voile, piège de focus, Échap. */
export function NavDrawer({ open, onClose, ...nav }: NavDrawerProps) {
  return open ? <DrawerPanel onClose={onClose} {...nav} /> : null;
}

function DrawerPanel({ onClose, ...nav }: Omit<NavDrawerProps, 'open'>) {
  const ref = useRef<HTMLDivElement>(null);
  useLayer(true, ref, { onEscape: onClose, onOutside: onClose });
  useEffect(() => {
    const previous = document.activeElement;
    if (ref.current) focusFirst(ref.current);
    return () => restoreFocus(previous);
  }, []);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (ref.current) trapTab(e, ref.current);
  };
  return (
    <div className={styles.drawerLayer}>
      <div className={styles.scrim} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Navigation" tabIndex={-1} className={styles.drawer} data-surface="solid" onKeyDown={onKeyDown}>
        <div className={styles.drawerHead}>
          <Logo size={26} />
        </div>
        <SidebarNav {...nav} onNavigate={onClose} />
      </div>
    </div>
  );
}
