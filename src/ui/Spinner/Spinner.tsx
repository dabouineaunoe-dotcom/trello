import styles from './Spinner.module.css';
import { cx } from '../utils/cx';

export interface SpinnerProps {
  /** Diamètre en px (défaut 16). */
  size?: number;
  /** Texte lu par les lecteurs d'écran (défaut « Chargement »). `''` = décoratif. */
  label?: string;
  className?: string;
}

/** Indicateur d'attente circulaire ; hérite de `currentColor`. */
export function Spinner({ size = 16, label = 'Chargement', className }: SpinnerProps) {
  return (
    <span
      className={cx(styles.spinner, className)}
      style={{ width: size, height: size }}
      role={label ? 'status' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    />
  );
}

export interface SkeletonProps {
  /** Largeur CSS (défaut 100 %). */
  width?: number | string;
  /** Hauteur CSS (défaut 14 px). */
  height?: number | string;
  /** Rayon CSS (défaut `--radius-sm`). */
  radius?: number | string;
  className?: string;
}

/** Bloc fantôme pendant un chargement. Décoratif : annoncer l'attente ailleurs (`aria-busy`). */
export function Skeleton({ width = '100%', height = 14, radius, className }: SkeletonProps) {
  return <span className={cx(styles.skeleton, className)} style={{ width, height, borderRadius: radius }} aria-hidden />;
}
