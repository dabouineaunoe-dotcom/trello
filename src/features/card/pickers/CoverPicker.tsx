import { ImagePlus } from 'lucide-react';
import { useRef, useState } from 'react';
import styles from './cover.module.css';
import p from './pickers.module.css';
import { LABEL_COLOR_NAMES } from '@/lib/colors';
import { maxAttachmentBytes, uploadFile } from '../lib/upload';
import { formatBytes } from '../lib/files';
import { actions, useAttachmentUrl, useCan, useCard } from '@/store';
import { LABEL_COLORS, type Attachment, type CardCover } from '@/types';
import { Button, ColorSwatch, cx } from '@/ui';

export interface CoverPickerProps {
  cardId: string;
  onClose: () => void;
}

function ImageChoice({ attachment, selected, disabled, onSelect }: { attachment: Attachment; selected: boolean; disabled: boolean; onSelect: () => void }) {
  const url = useAttachmentUrl(attachment);
  if (!url) return null;
  return (
    <button type="button" className={cx(styles.image, selected && styles.imageSelected)} aria-pressed={selected} disabled={disabled} onClick={onSelect}>
      <img src={url} alt={attachment.name} />
    </button>
  );
}

/**
 * Couverture : couleur ou image jointe, taille (normale / pleine).
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="Couverture">`.
 */
export function CoverPicker({ cardId }: CoverPickerProps) {
  const card = useCard(cardId);
  const canEdit = useCan(card?.boardId, 'card.edit');
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!card) return null;
  const cover = card.cover;
  const images = card.attachments.filter((a) => a.kind === 'file' && a.mime?.startsWith('image/'));
  const set = (next: Omit<CardCover, 'size'>) => actions.setCardCover(cardId, { ...next, size: cover?.size ?? 'normal' });

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    const res = await uploadFile(cardId, file);
    setBusy(false);
    if (res.ok) {
      setError(null);
      set({ kind: 'image', value: res.id });
    } else setError(res.message);
  };

  const sizeTile = (size: CardCover['size'], label: string) => (
    <button
      type="button"
      className={cx(styles.sizeTile, cover?.size === size && styles.sizeSelected)}
      aria-pressed={cover?.size === size}
      disabled={!cover || !canEdit}
      onClick={() => cover && actions.setCardCover(cardId, { ...cover, size })}
    >
      <span className={cx(styles.sizePreview, size === 'full' && styles.sizeFull)} aria-hidden>
        <span className={styles.sizeBand} />
        <span className={styles.sizeLine} />
        <span className={cx(styles.sizeLine, styles.sizeShort)} />
      </span>
      <span className={styles.sizeLabel}>{label}</span>
    </button>
  );

  return (
    <div className={p.stack}>
      <div className={p.group}>
        <span className={p.groupLabel}>Taille</span>
        <div className={p.twoCols}>
          {sizeTile('normal', 'Bandeau')}
          {sizeTile('full', 'Pleine carte')}
        </div>
      </div>
      {cover && canEdit ? (
        <Button variant="subtle" fullWidth onClick={() => actions.setCardCover(cardId, null)}>
          Retirer la couverture
        </Button>
      ) : null}
      <div className={p.group}>
        <span className={p.groupLabel}>Couleurs</span>
        <div className={styles.colors}>
          {LABEL_COLORS.map((color) => (
            <ColorSwatch
              key={color}
              color={`var(--label-${color}-base)`}
              checkColor={`var(--label-${color}-base-fg)`}
              label={LABEL_COLOR_NAMES[color]}
              shape="wide"
              disabled={!canEdit}
              selected={cover?.kind === 'color' && cover.value === color}
              onSelect={() => set({ kind: 'color', value: color })}
            />
          ))}
        </div>
      </div>
      <div className={p.group}>
        <span className={p.groupLabel}>Images jointes</span>
        {images.length > 0 ? (
          <div className={styles.images}>
            {images.map((a) => (
              <ImageChoice
                key={a.id}
                attachment={a}
                disabled={!canEdit}
                selected={cover?.kind === 'image' && cover.value === a.id}
                onSelect={() => set({ kind: 'image', value: a.id })}
              />
            ))}
          </div>
        ) : (
          <p className={p.note}>Aucune image jointe pour l’instant.</p>
        )}
        {canEdit ? (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className={styles.hiddenInput}
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Button variant="subtle" fullWidth iconLeft={<ImagePlus />} loading={busy} onClick={() => fileRef.current?.click()}>
              Importer une image
            </Button>
            <p className={p.note}>PNG, JPEG, GIF ou WebP, {formatBytes(maxAttachmentBytes())} au plus.</p>
          </>
        ) : null}
        {error ? (
          <p className={p.error} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
