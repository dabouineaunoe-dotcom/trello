import { CalendarClock } from 'lucide-react';
import styles from './PlannerPanel.module.css';
import { EmptyState } from '@/ui';

/**
 * RENDU PROVISOIRE (équipe Vues) — Planner. L'AppShell fournit le conteneur (colonne de droite
 * ≥ 1024 px, tiroir 640–1023 px, plein écran < 640 px) et superpose un bouton ✕ en haut à
 * droite à partir de 640 px : garder 48 px libres à droite de l'en-tête.
 */
export function PlannerPanel() {
  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Planner</h2>
      </header>
      <div className={styles.body}>
        <EmptyState
          compact
          headingLevel={3}
          icon={<CalendarClock />}
          title="Votre agenda s’affichera ici"
          description="Connectez votre agenda pour voir vos événements et planifier des cartes dans la semaine."
        />
      </div>
    </div>
  );
}
