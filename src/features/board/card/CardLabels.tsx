import type { MouseEvent } from 'react';
import styles from './CardTile.module.css';
import { actions, usePrefs } from '@/store';
import type { Board, ID } from '@/types';
import { LabelChip, cx } from '@/ui';

/**
 * Étiquettes du recto. Un clic bascule toutes les cartes entre pastilles et libellés
 * (préférence mémorisée : `prefs.labelsExpanded`).
 */
export function CardLabels({ board, labelIds, interactive }: { board: Board; labelIds: readonly ID[]; interactive: boolean }) {
  const expanded = usePrefs().labelsExpanded;
  const labels = board.labels.filter((l) => labelIds.includes(l.id));
  if (labels.length === 0) return null;
  const names = labels.map((l) => l.name || 'sans nom').join(', ');
  const chips = labels.map((l) => (
    <LabelChip key={l.id} color={l.color} shade={l.shade} name={l.name} size="sm" variant={expanded ? 'full' : 'pill'} />
  ));
  if (!interactive) return <div className={styles.labels}>{chips}</div>;
  return (
    <button
      type="button"
      className={cx(styles.labels, styles.labelsButton)}
      aria-label={`Étiquettes : ${names}. ${expanded ? 'Réduire en pastilles' : 'Afficher les libellés'}`}
      aria-pressed={expanded}
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        actions.setLabelsExpanded(!expanded);
      }}
    >
      {chips}
    </button>
  );
}
