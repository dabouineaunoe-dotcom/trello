import { Paperclip, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { AttachPicker } from './AttachPicker';
import { AttachmentRow } from './AttachmentRow';
import styles from './Attachments.module.css';
import { BoardThumb, CardThumb } from './LinkedThumb';
import { uploadFile } from '../lib/upload';
import { PickerPopover } from '../parts/PickerPopover';
import { Section } from '../parts/Section';
import { actions } from '@/store';
import type { Card } from '@/types';
import { Button, cx, IconButton, toast } from '@/ui';

/** Pièces jointes : cartes et tableaux liés (vignettes riches), fichiers et liens. Dépôt de fichiers. */
export function Attachments({ card, canEdit }: { card: Card; canEdit: boolean }) {
  const [over, setOver] = useState(false);
  if (card.attachments.length === 0) return null;
  const refs = card.attachments.filter((a) => a.kind === 'card' || a.kind === 'board');
  const files = card.attachments.filter((a) => a.kind === 'file' || a.kind === 'link');

  const onDrop = async (list: FileList) => {
    for (const file of Array.from(list)) {
      const res = await uploadFile(card.id, file);
      if (!res.ok) toast.error(`${file.name} : ${res.message}`);
    }
  };

  const remove = (id: string, title: string) => (
    <IconButton size="sm" label={`Retirer ${title}`} icon={<X />} onClick={() => actions.removeAttachment(card.id, id)} />
  );

  return (
    <Section
      icon={<Paperclip />}
      title="Pièces jointes"
      actions={
        canEdit ? (
          <PickerPopover cardId={card.id} title="Joindre" picker={AttachPicker}>
            {(pop) => (
              <Button {...pop.triggerProps} size="sm" variant="subtle" iconLeft={<Plus />}>
                Ajouter
              </Button>
            )}
          </PickerPopover>
        ) : null
      }
    >
      <div
        className={cx(styles.zone, over && styles.zoneOver)}
        onDragOver={(e) => {
          if (!canEdit || !e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (!canEdit) return;
          e.preventDefault();
          setOver(false);
          void onDrop(e.dataTransfer.files);
        }}
      >
        {refs.length > 0 ? (
          <ul className={styles.thumbs} aria-label="Cartes et tableaux joints">
            {refs.map((a) => (
              <li key={a.id}>
                {a.kind === 'card' ? (
                  <CardThumb cardId={a.refId ?? ''} trailing={canEdit ? remove(a.id, a.name) : null} />
                ) : (
                  <BoardThumb boardId={a.refId ?? ''} trailing={canEdit ? remove(a.id, a.name) : null} />
                )}
              </li>
            ))}
          </ul>
        ) : null}
        {files.length > 0 ? (
          <ul className={styles.rows} aria-label="Fichiers et liens">
            {files.map((a) => (
              <AttachmentRow key={a.id} card={card} attachment={a} canEdit={canEdit} />
            ))}
          </ul>
        ) : null}
        {over ? <div className={styles.dropHint}>Déposez pour joindre</div> : null}
      </div>
    </Section>
  );
}
