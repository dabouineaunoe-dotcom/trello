import { useId, useRef, type KeyboardEvent } from 'react';
import styles from './BackgroundMotionSetting.module.css';
import { MOTION_OPTIONS, REDUCED_MOTION_QUERY, setBackgroundMotion } from './motion';
import { useBackgroundMotion } from '@/store';
import { cx, useMediaQuery } from '@/ui';

export interface BackgroundMotionSettingProps {
  /** Masque le titre visible (le groupe garde son nom accessible). */
  hideLabel?: boolean;
  className?: string;
}

/**
 * Préférence « Animations des fonds » : activées, réduites ou désactivées (privée, par
 * utilisateur). Groupe de boutons radio : ← → pour changer, le choix s'applique tout de suite.
 */
export function BackgroundMotionSetting({ hideLabel = false, className }: BackgroundMotionSettingProps) {
  const value = useBackgroundMotion();
  const systemReduced = useMediaQuery(REDUCED_MOTION_QUERY);
  const labelId = useId();
  const groupRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = MOTION_OPTIONS.findIndex((o) => o.id === value);
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % MOTION_OPTIONS.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + MOTION_OPTIONS.length) % MOTION_OPTIONS.length;
    const option = MOTION_OPTIONS[next];
    if (!option) return;
    event.preventDefault();
    setBackgroundMotion(option.id);
    groupRef.current?.querySelector<HTMLButtonElement>(`[data-motion-option="${option.id}"]`)?.focus();
  };

  return (
    <div className={cx(styles.setting, className)}>
      <span id={labelId} className={hideLabel ? 'visually-hidden' : styles.label}>
        Animations des fonds
      </span>
      <div ref={groupRef} role="radiogroup" aria-labelledby={labelId} className={styles.group} onKeyDown={onKeyDown}>
        {MOTION_OPTIONS.map((option) => {
          const checked = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              title={option.description}
              data-motion-option={option.id}
              className={cx(styles.option, checked && styles.checked)}
              onClick={() => setBackgroundMotion(option.id)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {systemReduced ? <p className={styles.note}>Votre système demande de réduire les animations : les fonds restent fixes.</p> : null}
    </div>
  );
}
