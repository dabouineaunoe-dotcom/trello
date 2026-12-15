import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import styles from './Toaster.module.css';
import { toast, toastStore, type ToastItem } from './toastStore';
import { cx } from '../utils/cx';

/**
 * Zone d'affichage des toasts, montée une seule fois par l'AppShell. Pour en émettre :
 * `toast.show('Lien copié')`, `toast.undo('Carte archivée', annuler)` (voir `toastStore`).
 * Le minuteur se met en pause au survol et au focus.
 */
export function Toaster() {
  const items = useStore(toastStore, (s) => s.items);
  return (
    <div className={styles.region} role="region" aria-label="Notifications" data-layer-ignore>
      {items.map((item) => (
        <ToastView key={item.id} item={item} />
      ))}
    </div>
  );
}

function ToastView({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(item.duration);

  useEffect(() => {
    if (item.duration <= 0 || paused) return undefined;
    const started = Date.now();
    const timer = setTimeout(() => toast.dismiss(item.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(1200, remaining.current - (Date.now() - started));
    };
  }, [item.id, item.duration, paused]);

  return (
    <div
      className={cx(styles.toast, styles[item.tone])}
      role={item.tone === 'error' ? 'alert' : 'status'}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {item.tone === 'success' ? <CheckCircle2 className={styles.icon} aria-hidden /> : null}
      {item.tone === 'error' ? <AlertCircle className={styles.icon} aria-hidden /> : null}
      <span className={styles.message}>{item.message}</span>
      {item.action ? (
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            item.action?.onClick();
            toast.dismiss(item.id);
          }}
        >
          {item.action.label}
        </button>
      ) : null}
      <button type="button" className={styles.close} aria-label="Fermer la notification" onClick={() => toast.dismiss(item.id)}>
        <X aria-hidden />
      </button>
    </div>
  );
}
