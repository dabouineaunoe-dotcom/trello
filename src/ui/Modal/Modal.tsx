import { X } from 'lucide-react';
import { useEffect, useId, useRef, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import styles from './Modal.module.css';
import { IconButton } from '../Button/IconButton';
import { cx } from '../utils/cx';
import { focusFirst, restoreFocus, trapTab } from '../utils/focus';
import { useLayer } from '../utils/useLayer';

export interface ModalProps {
  open: boolean;
  /** Demande de fermeture : Échap, clic sur le voile, bouton ✕. */
  onClose: () => void;
  /** Titre visible (en-tête). Sans titre, fournir `ariaLabel`. */
  title?: string;
  /** Nom accessible quand le contenu gère son propre titre (fenêtre de carte). */
  ariaLabel?: string;
  /** `sm` 400 px (confirmation) · `md` 560 px (formulaire) · `lg` 768 px (fenêtre de carte) · `xl` 960 px. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** `center` (défaut) ou `top` : collée en haut, le voile défile (contenus longs). */
  align?: 'center' | 'top';
  /** `false` : le contenu gère ses marges (couverture bord à bord). */
  padded?: boolean;
  /** Pied : boutons d'action alignés à droite. */
  footer?: ReactNode;
  /** `false` pour ne pas fermer au clic sur le voile (saisie longue). */
  closeOnBackdrop?: boolean;
  /** Masque le ✕ (le contenu fournit le sien). */
  hideClose?: boolean;
  /** Élément à focaliser à l'ouverture (défaut : `[data-autofocus]` puis premier focalisable). */
  initialFocusRef?: RefObject<HTMLElement>;
  className?: string;
  children: ReactNode;
}

/**
 * Fenêtre modale : voile, piège de focus, Échap, retour du focus à la fermeture.
 * Sous 640 px elle occupe tout l'écran. Rendue dans un portail.
 */
export function Modal(props: ModalProps) {
  return props.open ? <ModalPanel {...props} /> : null;
}

function ModalPanel({
  onClose,
  title,
  ariaLabel,
  size = 'md',
  align = 'center',
  padded = true,
  footer,
  closeOnBackdrop = true,
  hideClose = false,
  initialFocusRef,
  className,
  children,
}: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const pressedOnBackdrop = useRef(false);

  useLayer(true, dialogRef, { onEscape: onClose });

  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement;
    if (initialFocusRef?.current) initialFocusRef.current.focus({ preventScroll: true });
    else if (dialog) focusFirst(dialog);
    return () => restoreFocus(previous);
  }, [initialFocusRef]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (dialogRef.current) trapTab(event, dialogRef.current);
  };
  const onBackdropDown = (event: PointerEvent<HTMLDivElement>) => {
    pressedOnBackdrop.current = event.target === event.currentTarget;
  };
  const onBackdropUp = (event: PointerEvent<HTMLDivElement>) => {
    if (closeOnBackdrop && pressedOnBackdrop.current && event.target === event.currentTarget) onClose();
    pressedOnBackdrop.current = false;
  };

  return createPortal(
    <div className={cx(styles.overlay, align === 'top' && styles.top)} onPointerDown={onBackdropDown} onPointerUp={onBackdropUp}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        tabIndex={-1}
        data-surface="solid"
        className={cx(styles.modal, styles[size], className)}
        onKeyDown={onKeyDown}
      >
        {title ? (
          <header className={styles.header}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
          </header>
        ) : null}
        <div className={cx(styles.body, padded && styles.padded)}>{children}</div>
        {footer ? <footer className={styles.footer}>{footer}</footer> : null}
        {hideClose ? null : <IconButton className={styles.close} label="Fermer" icon={<X />} onClick={onClose} round />}
      </div>
    </div>,
    document.body,
  );
}
