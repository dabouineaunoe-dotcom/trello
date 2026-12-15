import { Image as ImageIcon } from 'lucide-react';
import styles from './CardCover.module.css';
import { PickerPopover } from './PickerPopover';
import { CoverPicker } from '../pickers/CoverPicker';
import { labelVars, Button, cx } from '@/ui';
import { useCoverImageUrl } from '@/store';
import type { Card } from '@/types';

/** Bandeau de couverture bord à bord (couleur 116 px, image 160 px), avec le bouton « Couverture ». */
export function CardCover({ card, canEdit }: { card: Card; canEdit: boolean }) {
  const imageUrl = useCoverImageUrl(card);
  const cover = card.cover;
  if (!cover || (cover.kind === 'image' && !imageUrl)) return null;
  const style = cover.kind === 'color' ? { backgroundColor: labelVars(cover.value).backgroundColor } : undefined;
  return (
    <div className={cx(styles.cover, cover.kind === 'image' ? styles.image : styles.color)} style={style}>
      {cover.kind === 'image' && imageUrl ? (
        <>
          <img className={styles.backdrop} src={imageUrl} alt="" aria-hidden />
          <img className={styles.picture} src={imageUrl} alt="Image de couverture" />
        </>
      ) : null}
      {canEdit ? (
        <div className={styles.action}>
          <PickerPopover cardId={card.id} title="Couverture" picker={CoverPicker}>
            {(pop) => (
              <Button {...pop.triggerProps} size="sm" variant="secondary" iconLeft={<ImageIcon />} className={styles.button}>
                Couverture
              </Button>
            )}
          </PickerPopover>
        </div>
      ) : null}
    </div>
  );
}
