import { Search, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import s from './sections.module.css';
import { getPlatform, isPlatformReady } from '@/platform';
import { actions, searchPeople } from '@/store';
import type { Board, Member } from '@/types';
import { Avatar, Button, Input, toast } from '@/ui';

/** Inviter une personne (admin) : recherche dans l'organisation, ou membre local en autonome. */
export function InviteMember({ board }: { board: Board }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Member[]>([]);
  const local = isPlatformReady() ? getPlatform().identity.local : undefined;

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      void searchPeople(query.trim()).then((people) => {
        if (active) setResults(people);
      });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const invite = (person: Pick<Member, 'id' | 'name'>) => {
    const result = actions.setMemberRole(board.id, person.id, 'member');
    if (result?.ok) toast.success(`${person.name || 'Quelqu’un'} a rejoint le tableau.`);
  };
  const candidates = results.filter((p) => !board.memberIds.includes(p.id));
  const name = query.trim();
  const exact = results.some((p) => p.name.localeCompare(name, 'fr', { sensitivity: 'base' }) === 0);

  return (
    <section className={s.group}>
      <h3 className={s.groupTitle}>Inviter</h3>
      <Input iconLeft={<Search />} aria-label="Rechercher une personne" placeholder="Nom de la personne" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className={s.list}>
        {candidates.map((person) => (
          <li key={person.id} className={s.row}>
            <Avatar name={person.name || 'Quelqu’un'} color={person.color} src={person.avatarUrl} size="sm" tooltip={false} />
            <span className={s.grow}>{person.name || 'Quelqu’un'}</span>
            <Button size="sm" variant="subtle" onClick={() => invite(person)}>
              Inviter
            </Button>
          </li>
        ))}
      </ul>
      {local && name && !exact ? (
        <Button
          size="sm"
          variant="ghost"
          iconLeft={<UserPlus />}
          alignStart
          onClick={() => {
            invite(local.add({ name }));
            setQuery('');
          }}
        >
          Créer « {name} » et l’inviter
        </Button>
      ) : null}
      {candidates.length === 0 && !(local && name) ? (
        <p className={s.itemMeta}>{name ? 'Personne ne correspond à cette recherche.' : local ? 'Saisissez un nom pour ajouter une personne au tableau.' : 'Toutes les personnes proposées sont déjà membres.'}</p>
      ) : null}
    </section>
  );
}
