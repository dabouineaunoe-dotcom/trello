import { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './Tooltip.module.css';

export interface TooltipProps {
  /** Texte de l'infobulle. Vide = pas d'infobulle. */
  content: ReactNode;
  /** L'élément décrit (un seul enfant, focalisable de préférence). */
  children: ReactElement;
  /** Côté préféré (bascule si la place manque). Défaut `bottom`. */
  side?: 'top' | 'bottom';
  /** Raccourci clavier affiché à droite du texte. */
  shortcut?: string;
  /** Délai d'apparition au survol en ms (défaut 450). Immédiat au focus clavier. */
  delay?: number;
  /** `false` si le contenu répète le nom accessible de l'enfant (pas d'`aria-describedby`). */
  describe?: boolean;
}

interface Position {
  left: number;
  top: number;
}

/**
 * Infobulle au survol et au focus clavier. Masquée sur écran tactile : ne jamais y mettre une
 * information indispensable.
 */
export function Tooltip({ content, children, side = 'bottom', shortcut, delay = 450, describe = true }: TooltipProps) {
  const id = useId();
  const wrapRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Position | null>(null);

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const hide = useCallback(() => {
    cancel();
    setOpen(false);
    setPos(null);
  }, [cancel]);
  const show = useCallback(
    (wait: number) => {
      cancel();
      if (window.matchMedia('(hover: none)').matches) return;
      timer.current = setTimeout(() => setOpen(true), wait);
    },
    [cancel],
  );

  useEffect(() => cancel, [cancel]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', hide, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', hide, true);
    };
  }, [open, hide]);

  useLayoutEffect(() => {
    const target = wrapRef.current?.firstElementChild;
    const tip = tipRef.current;
    if (!open || !target || !tip) return;
    const a = target.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const gap = 6;
    const below = a.bottom + gap;
    const above = a.top - gap - t.height;
    const fitsBelow = below + t.height <= window.innerHeight - 4;
    const top = side === 'bottom' ? (fitsBelow ? below : above) : above >= 4 ? above : below;
    const left = Math.min(Math.max(4, a.left + a.width / 2 - t.width / 2), window.innerWidth - t.width - 4);
    setPos({ left, top });
  }, [open, side, content]);

  if (content === '' || content === null || content === undefined) return children;

  const child =
    describe && open && isValidElement<{ 'aria-describedby'?: string }>(children)
      ? cloneElement(children, { 'aria-describedby': id })
      : children;

  return (
    <span
      ref={wrapRef}
      className={styles.wrap}
      onPointerEnter={(e) => e.pointerType !== 'touch' && show(delay)}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(e) => {
        if (e.target instanceof Element && e.target.matches(':focus-visible')) show(0);
      }}
      onBlur={hide}
    >
      {child}
      {open
        ? createPortal(
            <div
              ref={tipRef}
              id={id}
              role="tooltip"
              className={styles.tooltip}
              style={pos ? { left: pos.left, top: pos.top, opacity: 1 } : { left: 0, top: 0, opacity: 0 }}
            >
              {content}
              {shortcut ? <kbd className={styles.shortcut}>{shortcut}</kbd> : null}
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}
