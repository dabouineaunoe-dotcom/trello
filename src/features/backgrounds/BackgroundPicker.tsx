import { useId, useState } from 'react';
import { AnimatedPanel } from './AnimatedPanel';
import styles from './BackgroundPicker.module.css';
import { PhotoPanel } from './PhotoPanel';
import { BOARD_COLORS, BOARD_GRADIENTS, type BackgroundPreset } from '@/lib/backgrounds';
import type { BoardBackground } from '@/types';
import { ColorSwatch, cx, Tabs, type TabItem } from '@/ui';

export interface BackgroundPickerProps {
  value: BoardBackground;
  onChange: (background: BoardBackground) => void;
  /** Version large (formulaire de création) : plus de colonnes. */
  compact?: boolean;
}

export type BackgroundTab = 'gradient' | 'color' | 'animated' | 'image';

const TABS: readonly TabItem<BackgroundTab>[] = [
  { id: 'gradient', label: 'Dégradés' },
  { id: 'color', label: 'Couleurs' },
  { id: 'animated', label: 'Animés' },
  { id: 'image', label: 'Photo' },
];

function Presets({ kind, presets, value, onChange, compact }: BackgroundPickerProps & { kind: 'color' | 'gradient'; presets: BackgroundPreset[] }) {
  return (
    <div className={cx(styles.grid, compact && styles.gridCompact)}>
      {presets.map((p) => (
        <ColorSwatch
          key={p.key}
          shape="wide"
          color={p.css}
          label={p.name}
          selected={value.kind === kind && value.value === p.key}
          onSelect={() => onChange({ kind, value: p.key })}
        />
      ))}
    </div>
  );
}

/**
 * Choix du fond d'un tableau, en quatre onglets : Dégradés · Couleurs · Animés · Photo. L'onglet
 * ouvert au départ est celui du fond courant ; changer d'onglet ne change pas le fond.
 */
export function BackgroundPicker({ value, onChange, compact }: BackgroundPickerProps) {
  const idBase = useId();
  const [tab, setTab] = useState<BackgroundTab>(value.kind);
  // La photo reste proposée dans son onglet même après le choix d'un autre fond.
  const [photo, setPhoto] = useState<BoardBackground | null>(value.kind === 'image' ? value : null);
  const change = (bg: BoardBackground) => {
    if (bg.kind === 'image') setPhoto(bg);
    onChange(bg);
  };
  const props = { value, onChange: change, compact };

  return (
    <div className={styles.picker}>
      <Tabs items={TABS} value={tab} onChange={setTab} ariaLabel="Type de fond" variant="segmented" size="sm" fullWidth idBase={idBase} />
      <div role="tabpanel" id={`${idBase}-panel-${tab}`} aria-labelledby={`${idBase}-tab-${tab}`} className={styles.panel}>
        {tab === 'gradient' ? <Presets {...props} kind="gradient" presets={BOARD_GRADIENTS} /> : null}
        {tab === 'color' ? <Presets {...props} kind="color" presets={BOARD_COLORS} /> : null}
        {tab === 'animated' ? <AnimatedPanel {...props} /> : null}
        {tab === 'image' ? <PhotoPanel value={value} photo={photo} onChange={change} /> : null}
      </div>
    </div>
  );
}
