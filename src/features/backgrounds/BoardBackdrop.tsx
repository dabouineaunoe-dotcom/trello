import { AnimatedScene } from './AnimatedScene';
import styles from './BoardBackdrop.module.css';
import { useSceneMotion } from './motion';
import { backgroundCss, backgroundFilter, clampBlur } from '@/lib/backgrounds';
import type { BoardBackground } from '@/types';

/** Un fond a besoin d'un calque dédié s'il est animé ou si c'est une photo floutée. */
export function needsBackdrop(bg: BoardBackground | undefined): boolean {
  return bg?.kind === 'animated' || backgroundFilter(bg) !== undefined;
}

export interface BoardBackdropProps {
  background: BoardBackground;
  /** Le tableau n'est pas affiché (recouvert) : l'animation se met en pause. */
  paused?: boolean;
}

/**
 * Calque de fond du tableau, monté par l'AppShell **derrière** toute la charpente : scène animée
 * (selon la préférence « Animations des fonds ») ou photo floutée, plus le voile de lisibilité.
 * Ne rend rien pour les fonds que l'AppShell peint déjà lui-même.
 */
export function BoardBackdrop({ background, paused = false }: BoardBackdropProps) {
  const motion = useSceneMotion();
  if (background.kind === 'animated') {
    return (
      <div className={styles.backdrop} data-backdrop="animated" aria-hidden>
        <AnimatedScene id={background.value} motion={motion} paused={paused} />
        <div className={styles.veil} />
      </div>
    );
  }
  const filter = backgroundFilter(background);
  if (!filter) return null;
  const blur = clampBlur(background.blur);
  return (
    <div className={styles.backdrop} data-backdrop="photo" aria-hidden>
      {/* le flou déborde : le calque dépasse de deux fois le rayon, le parent rogne */}
      <div className={styles.photo} style={{ background: backgroundCss(background), filter, inset: `${-2 * blur}px` }} />
      <div className={styles.veil} />
    </div>
  );
}
