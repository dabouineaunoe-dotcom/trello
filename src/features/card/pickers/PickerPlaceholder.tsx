import { Hammer } from 'lucide-react';
import styles from '../../placeholder.module.css';
import { Button } from '@/ui';

/** Contenu provisoire commun aux sélecteurs de la fenêtre de carte. */
export function PickerPlaceholder({ what, onClose }: { what: string; onClose: () => void }) {
  return (
    <div className={styles.stack}>
      <p className={styles.note}>
        <Hammer aria-hidden />
        <span>{what} arrive bientôt. Ce sélecteur est un contenu de popover : il ne fournit ni cadre ni titre.</span>
      </p>
      <Button variant="subtle" fullWidth onClick={onClose}>
        Fermer
      </Button>
    </div>
  );
}
