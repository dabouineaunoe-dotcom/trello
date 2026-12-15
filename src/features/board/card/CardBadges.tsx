import { AlignLeft, CheckSquare, Clock, Eye, Link2, MessageSquare, Paperclip, Tag } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './CardTile.module.css';
import { DUE_TONE, dueBadge, frontFields, plural } from './cardFront';
import { checklistProgress } from '@/store';
import type { Board, Card } from '@/types';
import { Badge } from '@/ui';

function Plain({ icon, spoken, children }: { icon: ReactNode; spoken: string; children?: ReactNode }) {
  return (
    <Badge size="sm" variant="plain" icon={icon} title={spoken}>
      {children ? <span aria-hidden>{children}</span> : null}
      <span className="visually-hidden">{spoken}</span>
    </Badge>
  );
}

/** Ligne de badges du recto : suivi, échéance, description, commentaires, pièces jointes, checklists, liens, champs. */
export function CardBadges({ card, board, meId }: { card: Card; board: Board; meId: string }) {
  const due = dueBadge(card);
  const progress = checklistProgress(card);
  const fields = frontFields(board, card);
  const watching = meId !== '' && card.watchers.includes(meId);
  const comments = card.comments.length;
  const attachments = card.attachments.length;
  const links = card.linkedCardIds.length;

  const any = watching || due || card.description.trim() || comments || attachments || progress.total || links || fields.length;
  if (!any) return null;

  return (
    <div className={styles.badges}>
      {watching ? <Plain icon={<Eye />} spoken="Vous suivez cette carte" /> : null}
      {due ? (
        <Badge size="sm" tone={DUE_TONE[due.status]} variant={due.status === 'later' || due.status === 'none' ? 'plain' : 'soft'} icon={<Clock />} title={due.spoken}>
          <span aria-hidden>{due.text}</span>
          <span className="visually-hidden">{due.spoken}</span>
        </Badge>
      ) : null}
      {card.description.trim() ? <Plain icon={<AlignLeft />} spoken="Cette carte a une description" /> : null}
      {comments ? (
        <Plain icon={<MessageSquare />} spoken={plural(comments, 'commentaire', 'commentaires')}>
          {comments}
        </Plain>
      ) : null}
      {attachments ? (
        <Plain icon={<Paperclip />} spoken={plural(attachments, 'pièce jointe', 'pièces jointes')}>
          {attachments}
        </Plain>
      ) : null}
      {progress.total ? (
        <Badge
          size="sm"
          tone={progress.done === progress.total ? 'success' : 'neutral'}
          variant={progress.done === progress.total ? 'soft' : 'plain'}
          icon={<CheckSquare />}
          title={`Checklists : ${progress.done} sur ${progress.total}`}
        >
          <span aria-hidden>
            {progress.done}/{progress.total}
          </span>
          <span className="visually-hidden">{`Checklists : ${progress.done} éléments terminés sur ${progress.total}`}</span>
        </Badge>
      ) : null}
      {links ? (
        <Plain icon={<Link2 />} spoken={plural(links, 'carte liée', 'cartes liées')}>
          {links}
        </Plain>
      ) : null}
      {fields.map((f) => (
        <Badge key={f.id} size="sm" variant="soft" icon={<Tag />} className={styles.field} title={f.text}>
          <span className={styles.fieldText}>{f.text}</span>
        </Badge>
      ))}
    </div>
  );
}
