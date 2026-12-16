import { Check } from 'lucide-react';
import { useState } from 'react';
import { AnimatedScene } from './AnimatedScene';
import { BackgroundMotionSetting } from './BackgroundMotionSetting';
import styles from './BackgroundPicker.module.css';
import { useSceneMotion } from './motion';
import { ANIMATED_BACKGROUNDS } from './registry';
import type { BoardBackground } from '@/types';
import { cx } from '@/ui';

export interface AnimatedPanelProps {
  value: BoardBackground;
  onChange: (background: BoardBackground) => void;
  compact?: boolean;
}

/**
 * Onglet « Animés » : une vignette par animation. Au repos, la vignette montre l'image fixe ;
 * elle ne s'anime qu'au survol ou au focus (une seule à la fois, pour ménager le processeur).
 */
export function AnimatedPanel({ value, onChange, compact }: AnimatedPanelProps) {
  const motion = useSceneMotion();
  const [hot, setHot] = useState<string | null>(null);
  const cool = (id: string) => setHot((current) => (current === id ? null : current));
  return (
    <div className={styles.animated}>
      <div className={cx(styles.thumbs, compact && styles.thumbsCompact)}>
        {ANIMATED_BACKGROUNDS.map((def) => {
          const selected = value.kind === 'animated' && value.value === def.id;
          return (
            <button
              key={def.id}
              type="button"
              className={cx(styles.thumb, selected && styles.thumbSelected)}
              aria-pressed={selected}
              aria-label={`${def.name} : ${def.description}`}
              title={def.description}
              onClick={() => onChange({ kind: 'animated', value: def.id })}
              onPointerEnter={() => setHot(def.id)}
              onPointerLeave={() => cool(def.id)}
              onFocus={() => setHot(def.id)}
              onBlur={() => cool(def.id)}
            >
              <span className={styles.thumbScene}>
                <AnimatedScene id={def.id} size="thumb" motion={hot === def.id ? motion : 'still'} />
                {selected ? <Check className={styles.thumbCheck} aria-hidden /> : null}
              </span>
              <span className={styles.thumbName}>{def.name}</span>
            </button>
          );
        })}
      </div>
      <BackgroundMotionSetting />
    </div>
  );
}
