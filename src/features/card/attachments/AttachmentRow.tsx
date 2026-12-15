import { ExternalLink, FileText, Globe, ImageOff, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import styles from './Attachments.module.css';
import { formatBytes, hostOf } from '../lib/files';
import { formatFull, formatRelative } from '@/lib/dates';
import { actions, useAttachmentUrl } from '@/store';
import type { Attachment, Card } from '@/types';
import { Badge, Button, IconButton, Input, Menu, Modal, usePopover } from '@/ui';

interface AttachmentRowProps {
  card: Card;
  attachment: Attachment;
  canEdit: boolean;
}

/** Pièce jointe « fichier » ou « lien » : aperçu, nom, détails, couverture, renommer, retirer. */
export function AttachmentRow({ card, attachment: a, canEdit }: AttachmentRowProps) {
  const url = useAttachmentUrl(a);
  const menu = usePopover('menu');
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(a.name);
  const [preview, setPreview] = useState(false);
  const isImage = a.kind === 'file' && Boolean(a.mime?.startsWith('image/'));
  const isCover = card.cover?.kind === 'image' && card.cover.value === a.id;
  const details = [a.kind === 'link' ? hostOf(a.url) : a.mime === 'application/pdf' ? 'PDF' : 'Image', formatBytes(a.bytes), `ajouté ${formatRelative(a.addedAt)}`]
    .filter(Boolean)
    .join(' · ');

  const rename = () => {
    if (name.trim() && name.trim() !== a.name) actions.renameAttachment(card.id, a.id, name);
    setRenaming(false);
  };

  const thumb = isImage && url ? (
    <button type="button" className={styles.thumb} onClick={() => setPreview(true)} aria-label={`Agrandir ${a.name}`}>
      <img src={url} alt="" />
    </button>
  ) : (
    <span className={styles.thumb} aria-hidden>
      {a.kind === 'link' ? <Globe /> : a.mime === 'application/pdf' ? <FileText /> : <ImageOff />}
      {a.mime === 'application/pdf' ? <span className={styles.thumbTag}>PDF</span> : null}
    </span>
  );

  return (
    <li className={styles.row}>
      {thumb}
      <div className={styles.rowText}>
        {renaming ? (
          <Input
            size="sm"
            value={name}
            aria-label="Nom de la pièce jointe"
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onBlur={rename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') rename();
              if (e.key === 'Escape') {
                e.stopPropagation();
                setName(a.name);
                setRenaming(false);
              }
            }}
          />
        ) : a.kind === 'link' && url ? (
          <a className={styles.rowName} href={url} target="_blank" rel="noopener noreferrer nofollow">
            {a.name}
            <ExternalLink className={styles.external} aria-label="(nouvel onglet)" />
          </a>
        ) : (
          <span className={styles.rowName}>{a.name}</span>
        )}
        <span className={styles.rowMeta} title={formatFull(a.addedAt)}>
          {details}
          {isCover ? (
            <Badge size="sm" tone="accent" className={styles.coverBadge}>
              Couverture
            </Badge>
          ) : null}
        </span>
        {isImage && canEdit ? (
          <Button
            size="sm"
            variant="ghost"
            className={styles.coverButton}
            onClick={() => actions.setCardCover(card.id, isCover ? null : { kind: 'image', value: a.id, size: card.cover?.size ?? 'normal' })}
          >
            {isCover ? 'Retirer la couverture' : 'Définir comme couverture'}
          </Button>
        ) : null}
      </div>
      {canEdit ? (
        <>
          <IconButton {...menu.triggerProps} size="sm" label={`Actions pour ${a.name}`} icon={<MoreHorizontal />} />
          <Menu
            open={menu.open}
            onClose={menu.close}
            anchorRef={menu.anchorRef}
            title={a.name}
            items={[
              {
                id: 'rename',
                label: 'Renommer',
                icon: <Pencil />,
                onSelect: () => {
                  setName(a.name);
                  setRenaming(true);
                },
              },
              { id: 'remove', label: 'Retirer', icon: <Trash2 />, danger: true, onSelect: () => actions.removeAttachment(card.id, a.id) },
            ]}
          />
        </>
      ) : null}
      {isImage && url ? (
        <Modal open={preview} onClose={() => setPreview(false)} title={a.name} size="xl">
          <img className={styles.previewImage} src={url} alt={a.name} />
        </Modal>
      ) : null}
    </li>
  );
}
