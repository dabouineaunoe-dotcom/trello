import { History } from 'lucide-react';
import { useMemo, useState } from 'react';
import styles from './Activity.module.css';
import { CommentComposer } from './CommentComposer';
import { CommentItem } from './CommentItem';
import { activityText, displayName } from '../lib/activityText';
import { Section } from '../parts/Section';
import { formatFull, formatRelative } from '@/lib/dates';
import { useCardActivity, useMe, useMembers } from '@/store';
import type { Activity, Card, Comment } from '@/types';
import { Avatar, Button } from '@/ui';

type Entry = { kind: 'comment'; at: string; comment: Comment } | { kind: 'activity'; at: string; activity: Activity };

/** Commentaires et journal d'activité mêlés ; « Afficher les détails » montre le journal. */
export function ActivityFeed({ card, canComment }: { card: Card; canComment: boolean }) {
  const me = useMe();
  const activity = useCardActivity(card.id);
  const [details, setDetails] = useState(false);
  const ids = useMemo(
    () => [...card.comments.map((c) => c.authorId), ...activity.flatMap((a) => [a.actorId, a.data.member ?? ''])].filter(Boolean),
    [card.comments, activity],
  );
  const people = useMembers(ids);
  const nameOf = (id: string) => displayName(people[id]);

  const entries = useMemo(() => {
    const list: Entry[] = card.comments.map((comment) => ({ kind: 'comment', at: comment.createdAt, comment }));
    if (details) for (const a of activity) if (a.type !== 'card.comment') list.push({ kind: 'activity', at: a.at, activity: a });
    return list.sort((x, y) => y.at.localeCompare(x.at));
  }, [card.comments, activity, details]);

  return (
    <Section
      icon={<History />}
      title="Activité"
      actions={
        <Button size="sm" variant="subtle" pressed={details} onClick={() => setDetails((d) => !d)}>
          {details ? 'Masquer les détails' : 'Afficher les détails'}
        </Button>
      }
    >
      {canComment ? <CommentComposer cardId={card.id} /> : null}
      {entries.length === 0 ? (
        <p className={styles.empty}>{details ? 'Aucune activité pour l’instant.' : 'Aucun commentaire. Affichez les détails pour voir l’historique.'}</p>
      ) : (
        <ol className={styles.feed} aria-label="Fil d’activité">
          {entries.map((e) =>
            e.kind === 'comment' ? (
              <CommentItem
                key={e.comment.id}
                cardId={card.id}
                comment={e.comment}
                author={people[e.comment.authorId]}
                mine={e.comment.authorId === me.id}
                canComment={canComment}
              />
            ) : (
              <li key={e.activity.id} className={styles.event}>
                <Avatar name={people[e.activity.actorId]?.name ?? ''} color={people[e.activity.actorId]?.color} size="sm" />
                <p className={styles.eventText}>
                  <strong className={styles.author}>{nameOf(e.activity.actorId)}</strong> {activityText(e.activity, nameOf)}
                  <time className={styles.eventTime} dateTime={e.activity.at} title={formatFull(e.activity.at)}>
                    {formatRelative(e.activity.at)}
                  </time>
                </p>
              </li>
            ),
          )}
        </ol>
      )}
    </Section>
  );
}
