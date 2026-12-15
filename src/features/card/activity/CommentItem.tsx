import { useState } from 'react';
import styles from './Activity.module.css';
import { MarkdownEditor } from '../description/MarkdownEditor';
import { useDraft } from '../lib/drafts';
import { displayName } from '../lib/activityText';
import { Markdown } from '../Markdown';
import { formatFull, formatRelative } from '@/lib/dates';
import { actions } from '@/store';
import type { Comment, Member } from '@/types';
import { Avatar } from '@/ui';

interface CommentItemProps {
  cardId: string;
  comment: Comment;
  author: Member | undefined;
  mine: boolean;
  canComment: boolean;
}

/** Commentaire Markdown ; l'auteur peut le modifier ou le supprimer (toast « Annuler »). */
export function CommentItem({ cardId, comment, author, mine, canComment }: CommentItemProps) {
  const [draft, setDraft] = useDraft(`${cardId}:comment:${comment.id}`);
  const [editing, setEditing] = useState(draft !== undefined);
  const editable = mine && canComment;

  const save = () => {
    actions.editComment(cardId, comment.id, draft ?? '');
    setDraft(undefined);
    setEditing(false);
  };
  const cancel = () => {
    setDraft(undefined);
    setEditing(false);
  };

  return (
    <li className={styles.entry}>
      <Avatar name={author?.name ?? ''} color={author?.color} {...(author?.avatarUrl ? { src: author.avatarUrl } : {})} size="md" />
      <div className={styles.entryBody}>
        <p className={styles.entryHead}>
          <strong className={styles.author}>{displayName(author)}</strong>
          <time className={styles.time} dateTime={comment.createdAt} title={formatFull(comment.createdAt)}>
            {formatRelative(comment.createdAt)}
          </time>
          {comment.editedAt ? (
            <span className={styles.time} title={`Modifié ${formatFull(comment.editedAt)}`}>
              (modifié)
            </span>
          ) : null}
        </p>
        {editable && editing ? (
          <MarkdownEditor
            value={draft ?? ''}
            onChange={setDraft}
            onSave={save}
            onCancel={cancel}
            ariaLabel="Modifier le commentaire"
            canSave={Boolean(draft?.trim())}
            minRows={3}
          />
        ) : (
          <div className={styles.bubble}>
            <Markdown source={comment.text} size="sm" />
          </div>
        )}
        {editable && !editing ? (
          <div className={styles.entryActions}>
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => {
                if (draft === undefined) setDraft(comment.text);
                setEditing(true);
              }}
            >
              Modifier
            </button>
            <span aria-hidden>·</span>
            <button type="button" className={styles.linkButton} onClick={() => actions.deleteComment(cardId, comment.id)}>
              Supprimer
            </button>
          </div>
        ) : null}
      </div>
    </li>
  );
}
