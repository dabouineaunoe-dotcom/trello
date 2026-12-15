import { useState } from 'react';
import { activityText } from './activityText';
import s from './sections.module.css';
import styles from './ActivitySection.module.css';
import { routeHash } from '@/app/router';
import { formatFull, formatRelative } from '@/lib/dates';
import { useBoardActivity, useMembers } from '@/store';
import type { Board } from '@/types';
import { Avatar, Button } from '@/ui';

const PAGE = 30;

/** Activité du tableau, la plus récente d'abord (200 entrées au plus, conservées par le store). */
export function ActivitySection({ board }: { board: Board }) {
  const all = useBoardActivity(board.id);
  const [count, setCount] = useState(PAGE);
  const shown = all.slice(0, count);
  const people = useMembers(shown.map((a) => a.actorId));

  if (all.length === 0) return <p className={s.empty}>Aucune activité pour l’instant.</p>;

  return (
    <div className={s.section}>
      <ol className={styles.feed}>
        {shown.map((a) => {
          const who = people[a.actorId];
          const name = who?.name || 'Quelqu’un';
          return (
            <li key={a.id} className={styles.entry}>
              <Avatar name={name} color={who?.color} src={who?.avatarUrl} size="sm" tooltip={false} />
              <div className={styles.text}>
                <p>
                  <strong>{name}</strong> {activityText(a)}
                </p>
                <p className={styles.meta}>
                  <time dateTime={a.at} title={formatFull(a.at)}>
                    {formatRelative(a.at)}
                  </time>
                  {a.cardId ? (
                    <>
                      {' · '}
                      <a href={routeHash({ name: 'card', cardId: a.cardId })} className={styles.link}>
                        Voir la carte
                      </a>
                    </>
                  ) : null}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {all.length > count ? (
        <Button variant="subtle" fullWidth onClick={() => setCount(count + PAGE)}>
          Afficher plus d’activité
        </Button>
      ) : null}
    </div>
  );
}
