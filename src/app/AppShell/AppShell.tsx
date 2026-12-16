import { SearchX, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef } from 'react';
import styles from './AppShell.module.css';
import { LoadingScreen } from './LoadingScreen';
import { NavDrawer, Sidebar } from './Sidebar';
import { SyncBanner } from './SyncBanner';
import { TabBar } from './TabBar';
import { SkipLink, TopBar } from './TopBar';
import { ErrorBoundary } from '../ErrorBoundary';
import { navigate, routeHash, type Route } from '../router';
import { appUi, useAppUi } from '../uiStore';
import { BoardBackdrop, needsBackdrop, stillBackgroundCss } from '@/features/backgrounds';
import { BoardPage } from '@/features/board/BoardPage';
import { CreateBoardDialog } from '@/features/home/CreateBoardDialog';
import { HomePage } from '@/features/home/HomePage';
// Enregistre « Planifier dans l'agenda » dès le démarrage (le panneau, lui, est chargé à la demande).
import '@/features/planner/plannerStore';
import { GlobalSearch } from '@/features/search/GlobalSearch';
import { ShortcutsHelp } from '@/features/search/ShortcutsHelp';
import { backgroundCss } from '@/lib/backgrounds';
import { actions, useBoard, useCard, usePrefs, useSync } from '@/store';
import { Button, EmptyState, IconButton, Modal, Spinner, cx, useIsDesktop, useIsMobile } from '@/ui';

// Découpage du paquet : la fenêtre de carte (Markdown, pièces jointes…) et le Planner se chargent
// à leur première ouverture.
const CardModal = lazy(() => import('@/features/card/CardModal').then((m) => ({ default: m.CardModal })));
const PlannerPanel = lazy(() => import('@/features/planner/PlannerPanel').then((m) => ({ default: m.PlannerPanel })));

export interface AppShellProps {
  route: Route;
}

function NotFound({ what }: { what: 'board' | 'card' }) {
  return (
    <div className={styles.centered}>
      <EmptyState
        icon={<SearchX />}
        title={what === 'board' ? 'Tableau introuvable' : 'Carte introuvable'}
        description={
          what === 'board'
            ? 'Ce tableau a été supprimé, ou vous n’y avez pas accès.'
            : 'Cette carte a été supprimée, ou son tableau ne vous est pas accessible.'
        }
        actions={
          <Button variant="primary" onClick={() => navigate({ name: 'home' })}>
            Voir mes tableaux
          </Button>
        }
      />
    </div>
  );
}

/**
 * Charpente de l'application : barre haute, barre latérale (repliable ≥ 1024 px, tiroir en
 * dessous), zone principale, Planner (colonne à droite ≥ 1024 px, tiroir entre 640 et 1023 px,
 * plein écran sur mobile) et barre d'onglets basse (< 640 px). Sur un tableau, toute la
 * charpente passe « en verre » au-dessus du fond du tableau.
 */
export function AppShell({ route }: AppShellProps) {
  const mobile = useIsMobile();
  const desktop = useIsDesktop();
  const sync = useSync();
  const prefs = usePrefs();
  const ui = useAppUi();

  // Le Planner s'ouvre par-dessus la dernière page consultée.
  const lastMain = useRef<Route>({ name: 'home' });
  if (route.name !== 'planner') lastMain.current = route;
  const mainRoute = route.name === 'planner' ? lastMain.current : route;
  const plannerOpen = route.name === 'planner';

  const ready = sync.status === 'ready';
  const card = useCard(mainRoute.name === 'card' ? mainRoute.cardId : undefined);
  const boardId = mainRoute.name === 'board' ? mainRoute.boardId : card?.boardId;
  const board = useBoard(boardId);
  const immersive = ready && board !== undefined;
  const hash = routeHash(route);

  // Navigation : referme les calques du shell et note le tableau comme « récemment consulté ».
  useEffect(() => {
    appUi.closeDrawer();
    appUi.closeSearch();
  }, [hash]);
  const visitedId = immersive ? board.id : undefined;
  useEffect(() => {
    if (visitedId) actions.visitBoard(visitedId);
  }, [visitedId]);
  useEffect(() => {
    if (desktop) appUi.closeDrawer();
  }, [desktop]);

  let main: JSX.Element;
  if (!ready) main = <LoadingScreen status={sync.status === 'ready' ? 'loading' : sync.status} errorMessage={sync.errorMessage} />;
  else if (mainRoute.name === 'home' || mainRoute.name === 'planner' || mainRoute.name === 'ui-kit') main = <HomePage />;
  else if (!board) main = <NotFound what={mainRoute.name} />;
  else main = <BoardPage key={board.id} boardId={board.id} />;

  const nav = { mainRoute, activeBoardId: board?.id, plannerOpen };
  const backdrop = immersive && needsBackdrop(board.background);

  return (
    <div
      className={cx(styles.shell, immersive && styles.immersive, plannerOpen && styles.withPlanner)}
      style={
        immersive
          ? { background: backdrop ? stillBackgroundCss(board.background) : `linear-gradient(var(--board-veil), var(--board-veil)), ${backgroundCss(board.background)}` }
          : undefined
      }
    >
      {/* Fond animé ou photo floutée : calque derrière toute la charpente ; en pause si le tableau est recouvert. */}
      {immersive && backdrop ? <BoardBackdrop background={board.background} paused={mobile && plannerOpen} /> : null}
      <SkipLink />
      <TopBar
        glass={immersive}
        {...nav}
        sidebarOpen={desktop ? prefs.sidebarOpen : ui.drawerOpen}
        onToggleSidebar={() => (desktop ? actions.setSidebarOpen(!prefs.sidebarOpen) : appUi.openDrawer())}
      />
      <SyncBanner />
      {desktop ? <Sidebar glass={immersive} open={prefs.sidebarOpen} {...nav} /> : <NavDrawer open={ui.drawerOpen} onClose={appUi.closeDrawer} {...nav} />}

      <main id="contenu" tabIndex={-1} className={styles.main} data-surface={immersive ? 'glass' : undefined}>
        <ErrorBoundary scope="section" resetKey={routeHash(mainRoute)}>
          {main}
        </ErrorBoundary>
      </main>

      {plannerOpen ? (
        <>
          {!desktop && !mobile ? <div className={styles.plannerScrim} onClick={() => navigate(mainRoute)} aria-hidden /> : null}
          <aside className={styles.planner} aria-label="Planner" data-surface="solid">
            {mobile ? null : (
              <IconButton className={styles.plannerClose} label="Fermer le Planner" icon={<X />} onClick={() => navigate(mainRoute)} />
            )}
            <ErrorBoundary scope="section" resetKey="planner">
              <Suspense fallback={<div className={styles.centered}><Spinner /></div>}>
                <PlannerPanel />
              </Suspense>
            </ErrorBoundary>
          </aside>
        </>
      ) : null}

      {mobile ? <TabBar active={ui.searchOpen ? 'search' : plannerOpen ? 'planner' : 'boards'} /> : null}

      {/* Calques globaux */}
      {ready && mainRoute.name === 'card' && card && board ? (
        <ErrorBoundary scope="section" resetKey={hash}>
          <Suspense fallback={null}>
            <CardModal key={card.id} cardId={card.id} onClose={() => navigate({ name: 'board', boardId: board.id })} />
          </Suspense>
        </ErrorBoundary>
      ) : null}
      <Modal open={mobile && ui.searchOpen} onClose={appUi.closeSearch} ariaLabel="Recherche" title="Recherche" size="md">
        <GlobalSearch />
      </Modal>
      <CreateBoardDialog open={ui.createBoardOpen} onClose={appUi.closeCreateBoard} />
      <ShortcutsHelp />
    </div>
  );
}
