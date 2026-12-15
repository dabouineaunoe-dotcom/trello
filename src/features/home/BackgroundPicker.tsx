import styles from './BackgroundPicker.module.css';
import { BOARD_COLORS, BOARD_GRADIENTS, type BackgroundPreset } from '@/lib/backgrounds';
import type { BoardBackground } from '@/types';
import { ColorSwatch } from '@/ui';

export interface BackgroundPickerProps {
  value: BoardBackground;
  onChange: (background: BoardBackground) => void;
  /** Version compacte (formulaire de création) : moins de colonnes. */
  compact?: boolean;
}

function Group({ title, kind, presets, value, onChange, compact }: BackgroundPickerProps & { title: string; kind: 'color' | 'gradient'; presets: BackgroundPreset[] }) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{title}</legend>
      <div className={compact ? styles.gridCompact : styles.grid}>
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
    </fieldset>
  );
}

/** Choix du fond d'un tableau : dégradés profonds puis couleurs unies (clés de `lib/backgrounds`). */
export function BackgroundPicker(props: BackgroundPickerProps) {
  return (
    <div className={styles.picker}>
      <Group {...props} title="Dégradés" kind="gradient" presets={BOARD_GRADIENTS} />
      <Group {...props} title="Couleurs" kind="color" presets={BOARD_COLORS} />
    </div>
  );
}
