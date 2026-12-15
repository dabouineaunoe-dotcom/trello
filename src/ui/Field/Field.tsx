import type { ReactNode } from 'react';
import styles from './Field.module.css';
import { cx } from '../utils/cx';

export interface FieldProps {
  /** Libellé visible, relié au champ par `htmlFor`. */
  label?: ReactNode;
  /** `id` du champ étiqueté. */
  htmlFor?: string;
  /** Aide sous le champ. */
  hint?: ReactNode;
  /** Message d'erreur (remplace l'aide, annoncé par `role="alert"`). */
  error?: ReactNode;
  /** `id` à donner au message (pour `aria-describedby`). */
  messageId?: string;
  /** Marque le champ comme obligatoire (astérisque). */
  required?: boolean;
  className?: string;
  children: ReactNode;
}

/** Habillage commun des champs : libellé au-dessus, aide ou erreur en dessous. */
export function Field({ label, htmlFor, hint, error, messageId, required, className, children }: FieldProps) {
  return (
    <div className={cx(styles.field, className)}>
      {label ? (
        <label className={styles.label} htmlFor={htmlFor}>
          {label}
          {required ? (
            <span className={styles.required} aria-hidden>
              {' '}
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p id={messageId} className={styles.error} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
