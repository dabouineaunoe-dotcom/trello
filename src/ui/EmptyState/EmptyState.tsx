import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';
import { cx } from '../utils/cx';

export interface EmptyStateProps {
  /** Ce qui manque, en une phrase courte (« Aucun tableau pour l’instant »). */
  title: string;
  /** Ce que la personne peut faire maintenant. */
  description?: ReactNode;
  /** Icône lucide dans la pastille. Sans icône : le motif Flowboard (trois barres en cascade). */
  icon?: ReactNode;
  /** Boutons d'action (le principal en premier). */
  actions?: ReactNode;
  /** `default` sur une surface · `glass` sur un fond de tableau. */
  tone?: 'default' | 'glass';
  /** Version compacte (popover, colonne, panneau latéral). */
  compact?: boolean;
  /** Niveau du titre (défaut `2`). */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Les trois barres en cascade de l'identité, en version estompée. */
function FlowMotif() {
  return (
    <svg viewBox="0 0 64 48" className={styles.motif} aria-hidden>
      <rect x="4" y="4" width="34" height="10" rx="5" opacity="1" />
      <rect x="14" y="19" width="34" height="10" rx="5" opacity="0.6" />
      <rect x="26" y="34" width="34" height="10" rx="5" opacity="0.3" />
    </svg>
  );
}

/** État vide : une invitation à agir, jamais un cul-de-sac. */
export function EmptyState({ title, description, icon, actions, tone = 'default', compact, headingLevel = 2, className }: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={cx(styles.empty, tone === 'glass' && styles.glass, compact && styles.compact, className)}>
      <div className={styles.art}>{icon ? <span className={styles.icon}>{icon}</span> : <FlowMotif />}</div>
      <Heading className={styles.title}>{title}</Heading>
      {description ? <p className={styles.description}>{description}</p> : null}
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </div>
  );
}
