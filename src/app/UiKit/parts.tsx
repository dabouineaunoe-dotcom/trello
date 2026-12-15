import type { ReactNode } from 'react';
import styles from './UiKit.module.css';

export function Section({ id, title, lead, children }: { id: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section className={styles.section} aria-labelledby={`kit-${id}`}>
      <header className={styles.sectionHead}>
        <h2 id={`kit-${id}`}>{title}</h2>
        {lead ? <p>{lead}</p> : null}
      </header>
      {children}
    </section>
  );
}

export function Demo({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? styles.demoWide : styles.demo}>
      <h3 className={styles.demoLabel}>{label}</h3>
      <div className={styles.demoBody}>{children}</div>
    </div>
  );
}
