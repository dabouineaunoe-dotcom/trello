import { useMemo, useState } from 'react';
import s from './sections.module.css';
import { VISIBILITY } from '../header/visibility';
import { usePerms } from '../usePerms';
import { formatDay } from '@/lib/dates';
import { renderMarkdown } from '@/lib/markdown';
import { ROLE_LABEL } from '@/lib/permissions';
import { actions, useMembers } from '@/store';
import type { Board } from '@/types';
import { Avatar, Button, Textarea } from '@/ui';

/** « À propos » : administrateurs, visibilité, description Markdown éditable (admin). */
export function AboutSection({ board }: { board: Board }) {
  const { admin } = usePerms(board.id);
  const admins = board.memberIds.filter((id) => board.roles[id] === 'admin');
  const people = useMembers(admins);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(board.description);
  const html = useMemo(() => renderMarkdown(board.description), [board.description]);
  const vis = VISIBILITY[board.visibility];

  const save = () => {
    actions.updateBoard(board.id, { description: draft.trim() });
    setEditing(false);
  };

  return (
    <div className={s.section}>
      <section className={s.group}>
        <h3 className={s.groupTitle}>{admins.length > 1 ? 'Administrateurs' : 'Administrateur'}</h3>
        <ul className={s.list}>
          {admins.map((id) => (
            <li key={id} className={s.row}>
              <Avatar name={people[id]?.name || 'Quelqu’un'} color={people[id]?.color} src={people[id]?.avatarUrl} size="md" tooltip={false} />
              <span className={s.grow}>{people[id]?.name || 'Quelqu’un'}</span>
              <span className={s.itemMeta}>{ROLE_LABEL.admin}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className={s.group}>
        <h3 className={s.groupTitle}>Visibilité</h3>
        <p className={s.text}>
          <strong>{vis.label}</strong> — {vis.description}
        </p>
        <p className={s.itemMeta}>Créé le {formatDay(board.createdAt)}</p>
      </section>
      <section className={s.group}>
        <h3 className={s.groupTitle}>Description</h3>
        {editing ? (
          <>
            <Textarea
              data-autofocus
              aria-label="Description du tableau"
              minRows={5}
              maxRows={16}
              value={draft}
              placeholder="De quoi parle ce tableau ? Markdown accepté."
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className={s.rowEnd}>
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Annuler
              </Button>
              <Button variant="primary" onClick={save}>
                Enregistrer
              </Button>
            </div>
          </>
        ) : board.description.trim() ? (
          <>
            <div className={s.markdown} dangerouslySetInnerHTML={{ __html: html }} />
            {admin ? (
              <Button
                variant="subtle"
                size="sm"
                onClick={() => {
                  setDraft(board.description);
                  setEditing(true);
                }}
              >
                Modifier la description
              </Button>
            ) : null}
          </>
        ) : admin ? (
          <button
            type="button"
            className={s.placeholder}
            onClick={() => {
              setDraft('');
              setEditing(true);
            }}
          >
            Ajoutez une description pour expliquer à quoi sert ce tableau…
          </button>
        ) : (
          <p className={s.empty}>Aucune description.</p>
        )}
      </section>
    </div>
  );
}
