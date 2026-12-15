import { CalendarDays } from 'lucide-react';
import styles from '../placeholder.module.css';
import { EmptyState } from '@/ui';

/**
 * RENDU PROVISOIRE (équipe Vues). Rendue par BoardPage sous l'en-tête du tableau, sur le fond
 * du tableau : la racine doit être `flex: 1; min-height: 0` et gérer son défilement.
 */
export function CalendarView({ boardId }: { boardId: string }) {
  return (
    <div className={styles.fill} data-board={boardId}>
      <EmptyState tone="glass" icon={<CalendarDays />} title="La vue Calendrier arrive bientôt" description="Les cartes placées sur leur échéance, au mois ou à la semaine." />
    </div>
  );
}
