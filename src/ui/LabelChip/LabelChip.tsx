import styles from './LabelChip.module.css';
import { labelVars } from './labelVars';
import { cx } from '../utils/cx';

export type LabelChipColor = 'green' | 'yellow' | 'orange' | 'red' | 'purple' | 'blue' | 'sky' | 'lime' | 'pink' | 'black';
export type LabelChipShade = 'light' | 'base' | 'dark';

export interface LabelChipProps {
  /** Teinte (`Label.color`). Valeur inconnue : ardoise. */
  color: LabelChipColor | (string & {});
  /** Nuance (`Label.shade`, défaut `base`). */
  shade?: LabelChipShade | (string & {});
  /** Nom de l'étiquette ; vide = pastille de couleur seule. */
  name?: string;
  /**
   * `full` libellé lisible (défaut) · `pill` pastille 40 × 8 px sans texte (recto de carte,
   * étiquettes repliées — le nom reste lu par les lecteurs d'écran).
   */
  variant?: 'full' | 'pill';
  /** `sm` 20 px (recto de carte) · `md` 24 px · `lg` 32 px (lignes du sélecteur d'étiquettes). */
  size?: 'sm' | 'md' | 'lg';
  /** Rend la pastille cliquable (`<button>`). */
  onClick?: () => void;
  /** Occupe toute la largeur (lignes du sélecteur). */
  block?: boolean;
  /** Nom de la couleur pour les lecteurs d'écran quand `name` est vide (« Vert foncé »). */
  colorName?: string;
  className?: string;
}

/** Étiquette de carte : 10 teintes × 3 nuances, texte toujours lisible (AA) sur son fond. */
export function LabelChip({ color, shade = 'base', name = '', variant = 'full', size = 'md', onClick, block, colorName, className }: LabelChipProps) {
  const spoken = name || colorName || 'Étiquette sans nom';
  const classes = cx(styles.chip, styles[variant], styles[size], block && styles.block, onClick && styles.interactive, className);
  const content = variant === 'pill' ? <span className="visually-hidden">{spoken}</span> : name ? <span className={styles.name}>{name}</span> : <span className="visually-hidden">{spoken}</span>;
  if (onClick) {
    return (
      <button type="button" className={classes} style={labelVars(color, shade)} onClick={onClick} title={variant === 'pill' ? spoken : undefined}>
        {content}
      </button>
    );
  }
  return (
    <span className={classes} style={labelVars(color, shade)} title={variant === 'pill' ? spoken : undefined}>
      {content}
    </span>
  );
}
