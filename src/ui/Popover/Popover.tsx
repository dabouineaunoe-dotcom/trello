import { ArrowLeft, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import styles from './Popover.module.css';
import { place, type Box, type Placement } from './position';
import { IconButton } from '../Button/IconButton';
import { cx } from '../utils/cx';
import { focusFirst, restoreFocus, trapTab } from '../utils/focus';
import { useLayer } from '../utils/useLayer';
import { useIsMobile } from '../utils/useMediaQuery';

export interface PopoverProps {
  /** Ouvert ou non (composant contrôlé). */
  open: boolean;
  /** Demande de fermeture : Échap, clic extérieur, bouton ✕. */
  onClose: () => void;
  /** Élément auquel le popover s'accroche (le déclencheur). Le focus y revient à la fermeture. */
  anchorRef?: RefObject<HTMLElement>;
  /** Alternative à `anchorRef` : point de l'écran (menu contextuel au clic droit). */
  anchorPoint?: { x: number; y: number } | null;
  /** Titre : affiche l'en-tête centré avec ✕. Sert de nom accessible. */
  title?: string;
  /** Nom accessible quand il n'y a pas de titre visible. */
  ariaLabel?: string;
  /** Affiche « ← Retour » dans l'en-tête (écrans imbriqués d'un sélecteur). */
  onBack?: () => void;
  /** Position préférée (défaut `bottom-start`). Bascule et se recale aux bords de l'écran. */
  placement?: Placement;
  /** Largeur en px (défaut 304). Ignorée en feuille basse. */
  width?: number;
  /** `false` pour retirer le padding du corps (listes bord à bord, menus). */
  padded?: boolean;
  /** Focus à l'ouverture : premier champ (`first`, défaut), le panneau (`panel`) ou rien (`none`). */
  initialFocus?: 'first' | 'panel' | 'none';
  /** Rôle ARIA du panneau (défaut `dialog`). */
  role?: 'dialog' | 'menu' | 'listbox';
  /** Pied fixe sous le corps défilant (boutons Enregistrer / Supprimer). */
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Panneau flottant ancré à un déclencheur. Sous 640 px il devient une **feuille basse** avec
 * voile. Fermeture : Échap, clic extérieur, ✕. Rendu dans un portail (`document.body`).
 */
export function Popover(props: PopoverProps) {
  return props.open ? <PopoverPanel {...props} /> : null;
}

function pointBox(p: { x: number; y: number }): Box {
  return { left: p.x, right: p.x, top: p.y, bottom: p.y, width: 0, height: 0 };
}

function PopoverPanel({
  onClose,
  anchorRef,
  anchorPoint,
  title,
  ariaLabel,
  onBack,
  placement = 'bottom-start',
  width = 304,
  padded = true,
  initialFocus = 'first',
  role = 'dialog',
  footer,
  className,
  children,
}: PopoverProps) {
  const mobile = useIsMobile();
  const panelRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties | null>(null);

  useLayer(true, panelRef, { onEscape: onClose, onOutside: onClose, ignore: anchorRef ? [anchorRef] : [] });

  // Position (ordinateur / tablette) : recalculée si le contenu, la fenêtre ou la page bougent.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (mobile || !panel) return undefined;
    const update = () => {
      const anchorEl = anchorRef?.current;
      const box: Box | null = anchorPoint ? pointBox(anchorPoint) : anchorEl ? anchorEl.getBoundingClientRect() : null;
      const w = Math.min(width, window.innerWidth - 16);
      const fallback: Box = pointBox({ x: window.innerWidth / 2 - w / 2, y: 80 });
      const p = place(box ?? fallback, w, panel.offsetHeight, placement, window.innerWidth, window.innerHeight);
      setStyle({ left: p.left, top: p.top, width: w, maxHeight: p.maxHeight });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [mobile, anchorRef, anchorPoint, placement, width]);

  // Focus : entre dans le panneau à l'ouverture, revient au déclencheur à la fermeture.
  useEffect(() => {
    const panel = panelRef.current;
    const previous = document.activeElement;
    // L'ancre est lue à la fermeture (elle peut avoir été remontée entre-temps).
    const anchorNow = () => anchorRef?.current ?? null;
    if (panel && initialFocus !== 'none') {
      if (initialFocus === 'panel') panel.focus({ preventScroll: true });
      else focusFirst(panel);
    }
    return () => {
      const active = document.activeElement;
      if (!active || active === document.body || panel?.contains(active)) {
        restoreFocus(anchorNow() ?? previous);
      }
    };
  }, [anchorRef, initialFocus]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (panelRef.current) trapTab(event, panelRef.current);
  };

  return createPortal(
    <>
      {mobile ? <div className={styles.scrim} aria-hidden /> : null}
      <div
        ref={panelRef}
        role={role}
        aria-modal={role === 'dialog' && mobile ? true : undefined}
        aria-label={title ?? ariaLabel}
        tabIndex={-1}
        data-surface="solid"
        className={cx(styles.popover, mobile ? styles.sheet : styles.floating, className)}
        style={mobile ? undefined : (style ?? { left: 0, top: 0, width, opacity: 0 })}
        onKeyDown={onKeyDown}
      >
        {mobile ? <div className={styles.grabber} aria-hidden /> : null}
        {title ? (
          <header className={styles.header}>
            {onBack ? (
              <IconButton className={styles.back} size="sm" label="Retour" icon={<ArrowLeft />} onClick={onBack} tooltip={false} />
            ) : null}
            <h2 className={styles.title}>{title}</h2>
            <IconButton className={styles.close} size="sm" label="Fermer" icon={<X />} onClick={onClose} tooltip={false} />
          </header>
        ) : null}
        <div className={cx(styles.body, padded && styles.padded)}>{children}</div>
        {footer ? <footer className={styles.footer}>{footer}</footer> : null}
      </div>
    </>,
    document.body,
  );
}
