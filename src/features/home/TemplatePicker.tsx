import { LayoutTemplate, Square } from 'lucide-react';
import styles from './CreateBoardDialog.module.css';
import { BOARD_TEMPLATES } from '@/lib/templates';
import { cx } from '@/ui';

const BLANK = { id: '', name: 'Tableau vide', description: 'Ajoutez vos propres listes.' };

/** Choix du point de départ : tableau vide ou modèle (Kanban, correctifs, équipe, hebdo). */
export function TemplatePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Point de départ</legend>
      <div className={styles.templates}>
        {[BLANK, ...BOARD_TEMPLATES].map((t) => (
          <label key={t.id || 'blank'} className={cx(styles.template, value === t.id && styles.templateOn)}>
            <input type="radio" name="board-template" className={styles.radio} checked={value === t.id} onChange={() => onChange(t.id)} />
            <span className={styles.templateIcon} aria-hidden>
              {t.id ? <LayoutTemplate /> : <Square />}
            </span>
            <span className={styles.templateText}>
              <span className={styles.templateName}>{t.name}</span>
              <span className={styles.templateDescription}>{t.description}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
