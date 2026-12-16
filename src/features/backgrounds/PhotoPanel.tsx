import { ImagePlus } from 'lucide-react';
import { useId, useRef, useState, type ChangeEvent } from 'react';
import styles from './BackgroundPicker.module.css';
import { formatKo, importPhoto, PHOTO_ACCEPT, photoByteLimit } from './photo';
import { clampBlur, MAX_BACKGROUND_BLUR } from '@/lib/backgrounds';
import type { BoardBackground } from '@/types';
import { Button } from '@/ui';

export interface PhotoPanelProps {
  value: BoardBackground;
  /** Dernière photo choisie dans ce sélecteur (reste proposée après un passage par un autre onglet). */
  photo: BoardBackground | null;
  onChange: (background: BoardBackground) => void;
}

/** Onglet « Photo » : import d'une image (réduite au besoin), aperçu et curseur de flou. */
export function PhotoPanel({ value, photo, onChange }: PhotoPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const blurId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const current = value.kind === 'image' ? value : photo;
  const active = value.kind === 'image';
  const blur = clampBlur(current?.blur);
  const limit = photoByteLimit();

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    setNote('');
    void importPhoto(file, limit).then((result) => {
      setBusy(false);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (result.compressed) setNote('Image réduite pour tenir dans la limite.');
      onChange({ kind: 'image', value: result.dataUrl, ...(blur ? { blur } : {}) });
    });
  };

  const setBlur = (next: number) => {
    if (!current) return;
    const clamped = clampBlur(next);
    onChange({ kind: 'image', value: current.value, ...(clamped ? { blur: clamped } : {}) });
  };

  return (
    <div className={styles.photo}>
      <input ref={inputRef} type="file" accept={PHOTO_ACCEPT} className="visually-hidden" tabIndex={-1} aria-hidden onChange={onFile} />
      {current ? (
        <>
          <button
            type="button"
            className={styles.photoPreview}
            aria-pressed={active}
            aria-label={active ? 'Photo de fond actuelle' : 'Reprendre cette photo comme fond'}
            onClick={() => onChange(current)}
          >
            {/* flou proportionnel : l'aperçu fait environ le quart de la largeur d'un tableau */}
            <span className={styles.photoImage} style={{ backgroundImage: `url("${current.value}")`, filter: blur ? `blur(${blur / 4}px)` : undefined }} />
          </button>
          <div className={styles.blurRow}>
            <label htmlFor={blurId} className={styles.blurLabel}>
              Flou
            </label>
            <input
              id={blurId}
              type="range"
              className={styles.range}
              min={0}
              max={MAX_BACKGROUND_BLUR}
              step={1}
              value={blur}
              aria-valuetext={blur ? `${blur} pixels` : 'Net'}
              onChange={(e) => setBlur(Number(e.target.value))}
            />
            <output htmlFor={blurId} className={styles.blurValue}>
              {blur ? `${blur} px` : 'Net'}
            </output>
          </div>
        </>
      ) : null}
      <Button variant="secondary" iconLeft={<ImagePlus />} loading={busy} onClick={() => inputRef.current?.click()}>
        {current ? 'Remplacer la photo' : 'Importer une photo'}
      </Button>
      <p className={styles.hint}>JPEG, PNG ou WebP, {formatKo(limit)} au plus. Une image plus lourde est réduite automatiquement.</p>
      {note ? <p className={styles.hint} role="status">{note}</p> : null}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
    </div>
  );
}
