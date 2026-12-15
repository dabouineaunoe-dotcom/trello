import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './ColorSwatch.module.css';
import { cx } from '../utils/cx';

export interface ColorSwatchProps {
  /** Valeur CSS de `background` : couleur, dégradé ou `var(--…)`. */
  color: string;
  /** Nom lu par les lecteurs d'écran et affiché en infobulle native (« Aurore », « Vert foncé »). */
  label: string;
  selected?: boolean;
  onSelect?: () => void;
  /** `sm` 24 px · `md` 32 px (défaut) · `lg` 40 px de haut. */
  size?: 'sm' | 'md' | 'lg';
  /** `square` (défaut) · `circle` · `wide` : remplit la cellule de grille (fonds de tableau, 16:10). */
  shape?: 'square' | 'circle' | 'wide';
  /** Couleur de la coche (défaut blanc ; passer le `fg` de l'étiquette pour les teintes claires). */
  checkColor?: string;
  disabled?: boolean;
  /** Contenu superposé (aperçu, icône). */
  children?: ReactNode;
  className?: string;
}

/**
 * Pastille de choix de couleur ou de fond. Dans un groupe, envelopper dans
 * `role="radiogroup"` n'est pas nécessaire : chaque pastille expose `aria-pressed`.
 */
export function ColorSwatch({ color, label, selected = false, onSelect, size = 'md', shape = 'square', checkColor = '#ffffff', disabled, children, className }: ColorSwatchProps) {
  return (
    <button
      type="button"
      className={cx(styles.swatch, styles[size], styles[shape], selected && styles.selected, className)}
      style={{ background: color, color: checkColor }}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      disabled={disabled}
      onClick={onSelect}
    >
      {children}
      {selected ? <Check className={styles.check} aria-hidden /> : null}
    </button>
  );
}
