import { Hammer } from 'lucide-react';
import styles from '../placeholder.module.css';

/**
 * RENDU PROVISOIRE (équipe Vues) — filtres du tableau : mot-clé, membres, étiquettes, échéance,
 * terminées. Contenu de popover uniquement : BoardPage fournit `<Popover title="Filtrer les cartes">`.
 */
export function FilterPopover({ boardId }: { boardId: string }) {
  return (
    <p className={styles.note} data-board={boardId}>
      <Hammer aria-hidden />
      <span>Les filtres arrivent bientôt : mot-clé, membres, étiquettes et échéance.</span>
    </p>
  );
}
