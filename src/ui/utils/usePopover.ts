import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';

export interface PopoverControl<T extends HTMLElement> {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  close: () => void;
  /** À passer à `<Popover anchorRef>` / `<Menu anchorRef>`. */
  anchorRef: RefObject<T>;
  /** À étaler sur le déclencheur : `<Button {...triggerProps}>`. */
  triggerProps: {
    ref: RefObject<T>;
    onClick: () => void;
    'aria-expanded': boolean;
    'aria-haspopup': 'dialog' | 'menu';
  };
}

/**
 * État d'ouverture + ancre d'un popover ou d'un menu.
 * @example
 * const labels = usePopover();
 * <Button {...labels.triggerProps}>Étiquettes</Button>
 * <Popover open={labels.open} onClose={labels.close} anchorRef={labels.anchorRef} title="Étiquettes">…</Popover>
 */
export function usePopover<T extends HTMLElement = HTMLButtonElement>(kind: 'dialog' | 'menu' = 'dialog'): PopoverControl<T> {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<T>(null);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const close = useCallback(() => setOpen(false), []);
  return useMemo(
    () => ({
      open,
      setOpen,
      toggle,
      close,
      anchorRef,
      triggerProps: { ref: anchorRef, onClick: toggle, 'aria-expanded': open, 'aria-haspopup': kind },
    }),
    [open, toggle, close, kind],
  );
}
