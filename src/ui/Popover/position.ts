export type Placement =
  | 'bottom-start'
  | 'bottom'
  | 'bottom-end'
  | 'top-start'
  | 'top'
  | 'top-end'
  | 'right-start'
  | 'left-start';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface Placed {
  left: number;
  top: number;
  maxHeight: number;
}

const clamp = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), Math.max(min, max));

/**
 * Place un panneau `w × h` près de `anchor` : côté préféré, bascule du côté opposé s'il offre
 * plus de place, puis maintien dans l'écran (marge `margin`).
 */
export function place(anchor: Box, w: number, h: number, placement: Placement, vw: number, vh: number, gap = 6, margin = 8): Placed {
  const [side, align = 'center'] = placement.split('-') as [string, string | undefined];
  let left: number;
  let top: number;

  if (side === 'bottom' || side === 'top') {
    const below = vh - anchor.bottom - gap - margin;
    const above = anchor.top - gap - margin;
    const wantBelow = side === 'bottom' ? h <= below || below >= above : !(h <= above || above >= below);
    top = wantBelow ? anchor.bottom + gap : anchor.top - gap - h;
    left = align === 'start' ? anchor.left : align === 'end' ? anchor.right - w : anchor.left + anchor.width / 2 - w / 2;
  } else {
    const after = vw - anchor.right - gap - margin;
    const before = anchor.left - gap - margin;
    const wantAfter = side === 'right' ? w <= after || after >= before : !(w <= before || before >= after);
    left = wantAfter ? anchor.right + gap : anchor.left - gap - w;
    top = anchor.top;
  }

  return {
    left: Math.round(clamp(left, margin, vw - w - margin)),
    top: Math.round(clamp(top, margin, vh - h - margin)),
    maxHeight: vh - margin * 2,
  };
}
