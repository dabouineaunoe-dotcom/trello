import { memo, useEffect, useRef } from 'react';
import { driveCssScene, mountCanvasScene } from './canvas/engine';
import { CANVAS_SCENES } from './canvas/scenes';
import { layerStyle } from './cssLayers';
import { motionPlan, type SceneMotion } from './motion';
import { seedOf } from './prng';
import { animatedStillCss, getAnimatedBackground } from './registry';
import styles from './scenes.module.css';
import { cx } from '@/ui';

export interface AnimatedSceneProps {
  /** Identifiant d'animation (`Board.background.value`). Inconnu = image fixe de repli. */
  id: string;
  motion: SceneMotion;
  /** Gèle la scène là où elle en est (tableau masqué). */
  paused?: boolean;
  /** `thumb` : vignette du sélecteur (scène allégée). */
  size?: 'board' | 'thumb';
  className?: string;
}

function SceneCanvas({ id, motion, paused, size }: { id: string; motion: SceneMotion; paused: boolean; size: 'board' | 'thumb' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const def = CANVAS_SCENES[id];
    if (!canvas || !def) return undefined;
    const plan = motionPlan(motion);
    return mountCanvasScene(canvas, def.create(seedOf(id)), {
      fps: Math.min(plan.fps, def.fps),
      timeScale: plan.timeScale,
      paused,
      // une vignette est minuscule : pleine résolution, sinon les points disparaissent
      resolution: size === 'thumb' ? 1 : def.resolution,
    });
  }, [id, motion, paused, size]);
  return <canvas ref={ref} className={styles.canvas} />;
}

/**
 * Une scène animée, décorative (`aria-hidden`) : calques CSS et, pour certaines, un canevas 2D.
 * Remplit son parent positionné. `motion="still"` = image fixe représentative.
 */
export const AnimatedScene = memo(function AnimatedScene({ id, motion, paused = false, size = 'board', className }: AnimatedSceneProps) {
  const def = getAnimatedBackground(id);
  const rootRef = useRef<HTMLDivElement>(null);
  const cssAnimated = def !== undefined && def.engine === 'css';
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !cssAnimated) return undefined;
    const plan = motionPlan(motion);
    return driveCssScene(root, { fps: plan.fps, timeScale: plan.timeScale, paused });
  }, [id, cssAnimated, motion, paused]);

  if (!def) return <div className={cx(styles.scene, className)} style={{ background: animatedStillCss(id) }} aria-hidden />;
  return (
    <div ref={rootRef} className={cx(styles.scene, styles[def.id], className)} data-scene={def.id} data-motion={motion} data-size={size} data-paused={paused ? '' : undefined} aria-hidden>
      {Array.from({ length: def.layers }, (_, i) => (
        <i key={i} style={layerStyle(def.id, i)} />
      ))}
      {def.engine === 'canvas' ? <SceneCanvas id={def.id} motion={motion} paused={paused} size={size} /> : null}
    </div>
  );
});
