import { Table2 } from 'lucide-react';
import styles from '../placeholder.module.css';
import { EmptyState } from '@/ui';

/**
 * RENDU PROVISOIRE (équipe Vues). Rendue par BoardPage sous l'en-tête du tableau, sur le fond
 * du tableau : la racine doit être `flex: 1; min-height: 0` et gérer son défilement.
 */
export function TableView({ boardId }: { boardId: string }) {
  return (
    <div className={styles.fill} data-board={boardId}>
      <EmptyState tone="glass" icon={<Table2 />} title="La vue Table arrive bientôt" description="Une ligne par carte, triable par colonne, avec édition en ligne de la liste et de l’échéance." />
    </div>
  );
}
