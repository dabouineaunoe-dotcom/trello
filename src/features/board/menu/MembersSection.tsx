import { LogOut, UserMinus } from 'lucide-react';
import { InviteMember } from './InviteMember';
import s from './sections.module.css';
import { usePerms } from '../usePerms';
import { navigate } from '@/app/router';
import { ROLE_DESCRIPTION, ROLE_LABEL } from '@/lib/permissions';
import { actions, useMe, useMembers } from '@/store';
import { BOARD_ROLES, type Board, type BoardRole } from '@/types';
import { Avatar, IconButton, Select, cx } from '@/ui';

/** « Membres et rôles » (SPEC §5.7) : rôles, retrait, départ, invitation. Il reste toujours un admin. */
export function MembersSection({ board }: { board: Board }) {
  const { admin } = usePerms(board.id);
  const me = useMe();
  const people = useMembers(board.memberIds);
  const order: Record<BoardRole, number> = { admin: 0, member: 1, observer: 2 };
  const ids = [...board.memberIds].sort((a, b) => (order[board.roles[a] ?? 'observer'] - order[board.roles[b] ?? 'observer']) || (people[a]?.name ?? '').localeCompare(people[b]?.name ?? '', 'fr'));

  return (
    <div className={s.section}>
      <section className={s.group}>
        <h3 className={s.groupTitle}>
          {ids.length} membre{ids.length > 1 ? 's' : ''}
        </h3>
        <ul className={s.list}>
          {ids.map((id) => {
            const person = people[id];
            const role = board.roles[id] ?? 'observer';
            const name = person?.name || 'Quelqu’un';
            const self = id === me.id;
            return (
              <li key={id} className={s.item}>
                <Avatar name={name} color={person?.color} src={person?.avatarUrl} size="md" tooltip={false} />
                <span className={cx(s.itemTitle, s.itemTitleTruncate)} title={self ? `${name} (vous)` : name}>
                  {name}
                  {self ? <span className={s.itemMeta}> (vous)</span> : null}
                </span>
                {admin ? (
                  <Select
                    wrapperClassName={s.roleSelect}
                    size="sm"
                    aria-label={`Rôle de ${name}`}
                    value={role}
                    onChange={(e) => actions.setMemberRole(board.id, id, e.target.value as BoardRole)}
                    options={BOARD_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
                  />
                ) : (
                  <span className={s.itemMeta}>{ROLE_LABEL[role]}</span>
                )}
                {self ? (
                  <IconButton
                    size="sm"
                    icon={<LogOut />}
                    label="Quitter le tableau"
                    onClick={() => {
                      const result = actions.removeMember(board.id, id);
                      if (result?.ok && board.visibility === 'private') navigate({ name: 'home' });
                    }}
                  />
                ) : admin ? (
                  <IconButton size="sm" icon={<UserMinus />} label={`Retirer ${name} du tableau`} onClick={() => actions.removeMember(board.id, id)} />
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
      {admin ? <InviteMember board={board} /> : null}
      <section className={s.group}>
        <h3 className={s.groupTitle}>Rôles</h3>
        <dl className={s.list}>
          {BOARD_ROLES.map((r) => (
            <div key={r} className={s.text}>
              <dt>
                <strong>{ROLE_LABEL[r]}</strong>
              </dt>
              <dd>{ROLE_DESCRIPTION[r]}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
