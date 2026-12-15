import { CalendarDays, PanelLeft, Plus } from 'lucide-react';
import { BoardSwitcher } from './BoardSwitcher';
import { AccountMenu, ThemeButton } from './menus';
import styles from './TopBar.module.css';
import { navigate, routeHash, type Route } from '../router';
import { appUi } from '../uiStore';
import { GlobalSearch } from '@/features/search/GlobalSearch';
import { selectCanCreateBoard, useMe, useStore } from '@/store';
import { Avatar, Button, IconButton, Logo, cx, useIsDesktop, useIsMobile, usePopover } from '@/ui';

export interface TopBarProps {
  /** Barre posée sur un fond de tableau : habillage en verre, texte clair. */
  glass: boolean;
  /** Route affichée dans la zone principale (sous le Planner éventuel). */
  mainRoute: Route;
  activeBoardId?: string;
  plannerOpen: boolean;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

/** Barre haute : navigation, sélecteur de tableaux, recherche, création, thème, compte. */
export function TopBar({ glass, mainRoute, activeBoardId, plannerOpen, sidebarOpen, onToggleSidebar }: TopBarProps) {
  const mobile = useIsMobile();
  const desktop = useIsDesktop();
  const me = useMe();
  const canCreate = useStore(selectCanCreateBoard);
  const account = usePopover('menu');
  const iconVariant = glass ? 'glass' : 'ghost';

  return (
    <header className={cx(styles.topbar, glass && styles.glass)} data-surface={glass ? 'glass' : undefined}>
      {mobile ? null : (
        <IconButton
          variant={iconVariant}
          label={desktop ? (sidebarOpen ? 'Replier la barre latérale' : 'Déplier la barre latérale') : 'Ouvrir la navigation'}
          icon={<PanelLeft />}
          aria-expanded={sidebarOpen}
          onClick={onToggleSidebar}
        />
      )}
      <a href="#home" className={styles.brand} aria-label="Flowboard — accueil">
        <Logo tone={glass ? 'white' : 'color'} size={mobile ? 24 : 26} />
      </a>
      {mobile ? null : <BoardSwitcher activeId={activeBoardId} glass={glass} />}

      <div className={styles.search}>{mobile ? null : <GlobalSearch />}</div>

      <div className={styles.actions}>
        {mobile ? (
          <IconButton
            variant={glass ? 'glass' : 'primary'}
            className={glass ? styles.createGlass : undefined}
            label="Créer un tableau"
            icon={<Plus />}
            disabled={!canCreate}
            onClick={appUi.openCreateBoard}
          />
        ) : (
          <>
            <Button
              variant={glass ? 'glass' : 'primary'}
              className={glass ? styles.createGlass : undefined}
              iconLeft={<Plus />}
              disabled={!canCreate}
              onClick={appUi.openCreateBoard}
            >
              Créer
            </Button>
            <IconButton
              variant={iconVariant}
              label={plannerOpen ? 'Fermer le Planner' : 'Ouvrir le Planner'}
              icon={<CalendarDays />}
              pressed={plannerOpen}
              onClick={() => navigate(plannerOpen ? mainRoute : { name: 'planner' })}
            />
            <ThemeButton glass={glass} />
            <button {...account.triggerProps} type="button" className={styles.account} aria-label={`Compte : ${me.name || 'Invité'}`}>
              <Avatar name={me.name} color={me.color} src={me.avatarUrl} size="md" tooltip={false} />
            </button>
            <AccountMenu open={account.open} onClose={account.close} anchorRef={account.anchorRef} />
          </>
        )}
      </div>
    </header>
  );
}

/** Lien d'évitement pour le clavier. */
export function SkipLink() {
  return (
    <a className={styles.skip} href={routeHash({ name: 'home' })} onClick={(e) => {
      e.preventDefault();
      document.getElementById('contenu')?.focus();
    }}>
      Aller au contenu
    </a>
  );
}
