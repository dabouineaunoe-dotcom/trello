import { useId } from 'react';
import styles from './Logo.module.css';
import { cx } from '../utils/cx';

export interface LogoProps {
  /** `full` symbole + nom (défaut) · `mark` symbole seul. */
  variant?: 'full' | 'mark';
  /** `color` dégradé indigo-violet (défaut) · `white` sur fond de tableau · `current` hérite de la couleur. */
  tone?: 'color' | 'white' | 'current';
  /** Hauteur du symbole en px (défaut 24). Le nom s'adapte. */
  size?: number;
  className?: string;
}

/**
 * Logo Flowboard : trois cartes en cascade, de plus en plus légères — le travail qui avance
 * de colonne en colonne. Dessin original.
 */
export function Logo({ variant = 'full', tone = 'color', size = 24, className }: LogoProps) {
  const gradientId = useId();
  const fill = tone === 'color' ? `url(#${gradientId})` : 'currentColor';
  return (
    <span
      className={cx(styles.logo, tone === 'white' && styles.white, className)}
      role="img"
      aria-label="Flowboard"
      style={{ fontSize: size }}
    >
      <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className={styles.mark}>
        {tone === 'color' ? (
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--logo-from, #5a46e0)" />
              <stop offset="1" stopColor="var(--logo-to, #a855f0)" />
            </linearGradient>
          </defs>
        ) : null}
        <rect x="3" y="5" width="17" height="6" rx="3" fill={fill} />
        <rect x="8" y="13" width="17" height="6" rx="3" fill={fill} opacity="0.78" />
        <rect x="13" y="21" width="16" height="6" rx="3" fill={fill} opacity="0.52" />
      </svg>
      {variant === 'full' ? (
        <span className={styles.word} aria-hidden>
          Flowboard
        </span>
      ) : null}
    </span>
  );
}
