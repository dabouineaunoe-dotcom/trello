import { useState } from 'react';
import styles from './Activity.module.css';
import { MarkdownEditor } from '../description/MarkdownEditor';
import { useDraft } from '../lib/drafts';
import { actions, useMe } from '@/store';
import { Avatar } from '@/ui';

/** Zone « Écrire un commentaire… » (Markdown). Le brouillon est conservé. */
export function CommentComposer({ cardId }: { cardId: string }) {
  const me = useMe();
  const [draft, setDraft] = useDraft(`${cardId}:comment`);
  const [open, setOpen] = useState(draft !== undefined);

  const save = () => {
    if (actions.addComment(cardId, draft ?? '')) {
      setDraft(undefined);
      setOpen(false);
    }
  };

  return (
    <div className={styles.composer}>
      <Avatar name={me.name} color={me.color} {...(me.avatarUrl ? { src: me.avatarUrl } : {})} size="md" />
      <div className={styles.entryBody}>
        {open ? (
          <MarkdownEditor
            value={draft ?? ''}
            onChange={setDraft}
            onSave={save}
            onCancel={() => {
              setDraft(undefined);
              setOpen(false);
            }}
            ariaLabel="Nouveau commentaire"
            placeholder="Écrire un commentaire…"
            saveLabel="Publier"
            canSave={Boolean(draft?.trim())}
            minRows={3}
          />
        ) : (
          <button type="button" className={styles.fakeInput} onClick={() => setOpen(true)}>
            Écrire un commentaire…
          </button>
        )}
      </div>
    </div>
  );
}
