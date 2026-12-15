import { CalendarClock, CalendarOff, CircleAlert } from 'lucide-react';
import { PlannerConnected } from './PlannerConnected';
import styles from './PlannerPanel.module.css';
import { usePlannerUi } from './plannerStore';
import { calendarAdapter, useCalendarStatus } from './useCalendar';
import { useStore } from '@/store';
import { Button, EmptyState, Skeleton } from '@/ui';

function connect(): void {
  void calendarAdapter().connect();
}

/**
 * Planner (SPEC §5.5). L'AppShell fournit le conteneur (colonne de droite ≥ 1024 px, tiroir
 * 640–1023 px, plein écran < 640 px) et un ✕ en haut à droite : 48 px libres à droite de l'en-tête.
 * États : non disponible, non connecté, connexion, erreur (Réessayer), connecté.
 */
export function PlannerPanel() {
  const status = useCalendarStatus();
  const kind = calendarAdapter().kind;
  const pendingId = usePlannerUi((s) => s.pendingCardId);
  const pendingTitle = useStore((s) => (pendingId ? s.cards[pendingId]?.title : undefined));
  const connectLabel = kind === 'google' ? 'Se connecter avec Google' : 'Connecter mon agenda';

  let body: JSX.Element;
  switch (status.state) {
    case 'connected':
      body = <PlannerConnected />;
      break;
    case 'connecting':
      body = (
        <div className={styles.center} aria-busy="true">
          <div className={styles.connecting}>
            <Skeleton height={28} width="70%" radius={8} />
            <Skeleton height={120} radius={12} />
            <p className={styles.muted}>Connexion à votre agenda… Une fenêtre peut vous demander l’autorisation.</p>
          </div>
        </div>
      );
      break;
    case 'unavailable':
      body = (
        <div className={styles.center}>
          <EmptyState compact headingLevel={3} icon={<CalendarOff />} title="Agenda non disponible" description={status.reason} />
        </div>
      );
      break;
    case 'error':
      body = (
        <div className={styles.center}>
          <EmptyState
            compact
            headingLevel={3}
            icon={<CircleAlert />}
            title="L’agenda n’a pas pu se connecter"
            description={status.message}
            actions={
              <Button variant="primary" onClick={connect}>
                Réessayer
              </Button>
            }
          />
        </div>
      );
      break;
    default:
      body = (
        <div className={styles.center}>
          <EmptyState
            compact
            headingLevel={3}
            icon={<CalendarClock />}
            title={pendingTitle ? `Planifier « ${pendingTitle} »` : 'Votre semaine, à côté de vos cartes'}
            description={
              kind === 'google'
                ? 'Connectez votre compte Google pour voir vos événements, en créer et planifier vos cartes sur des créneaux de travail.'
                : 'Connectez Google Agenda pour voir vos événements, en créer et planifier vos cartes sur des créneaux de travail. L’accès vous sera demandé une fois.'
            }
            actions={
              <Button variant="primary" onClick={connect}>
                {connectLabel}
              </Button>
            }
          />
        </div>
      );
  }

  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h2 className={styles.title}>Planner</h2>
          {status.state === 'connected' && status.account ? <span className={styles.account}>{status.account}</span> : null}
        </div>
      </header>
      {body}
    </div>
  );
}
