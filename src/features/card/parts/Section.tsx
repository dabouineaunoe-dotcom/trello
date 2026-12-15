import type { ReactNode } from 'react';
import styles from './Section.module.css';
import { cx } from '@/ui';

interface SectionProps {
  icon: ReactNode;
  title: string;
  /** Contrôles à droite du titre (Modifier, Masquer les détails…). */
  actions?: ReactNode;
  /** Élément de titre (défaut `h3`). */
  as?: 'h3' | 'h4';
  className?: string;
  children?: ReactNode;
}

/** Section de la fenêtre de carte : icône 20 px, titre 16 / 700, contenu aligné sous le titre. */
export function Section({ icon, title, actions, as: Heading = 'h3', className, children }: SectionProps) {
  return (
    <section className={cx(styles.section, className)} aria-label={title}>
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden>
          {icon}
        </span>
        <Heading className={styles.title}>{title}</Heading>
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
      {children ? <div className={styles.body}>{children}</div> : null}
    </section>
  );
}
