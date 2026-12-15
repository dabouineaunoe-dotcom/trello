import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PersonOption } from './PersonOption';
import p from './pickers.module.css';
import { foldText } from '@/lib/filters';
import { actions, searchPeople, useBoard, useCan, useCard, useMembers } from '@/store';
import type { Member } from '@/types';
import { Input, Spinner } from '@/ui';

export interface MembersPickerProps {
  cardId: string;
  onClose: () => void;
}

/** Résultats de `searchPeople`, recalculés (avec un léger délai) quand la requête change. */
function usePeopleSearch(query: string): { people: Member[]; loading: boolean } {
  const [state, setState] = useState<{ people: Member[]; loading: boolean }>({ people: [], loading: true });
  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true }));
    const timer = window.setTimeout(
      () => {
        void searchPeople(query.trim()).then((people) => {
          if (active) setState({ people, loading: false });
        });
      },
      query ? 200 : 0,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);
  return state;
}

/**
 * Membres de la carte : membres du tableau, puis personnes de l'organisation (`searchPeople`).
 * Contenu de popover uniquement : l'appelant fournit `<Popover title="Membres">`.
 */
export function MembersPicker({ cardId }: MembersPickerProps) {
  const card = useCard(cardId);
  const board = useBoard(card?.boardId);
  const canEdit = useCan(card?.boardId, 'card.edit');
  const isAdmin = useCan(card?.boardId, 'board.admin');
  const [query, setQuery] = useState('');
  const search = usePeopleSearch(query);
  const known = useMembers(useMemo(() => [...(board?.memberIds ?? []), ...(card?.memberIds ?? [])], [board?.memberIds, card?.memberIds]));

  if (!card || !board) return null;
  const q = foldText(query.trim());
  const matches = (m: Member | undefined): m is Member => m !== undefined && (!q || foldText(m.name).includes(q));
  const onCard = card.memberIds.map((id) => known[id]).filter(matches);
  const onBoard = board.memberIds.filter((id) => !card.memberIds.includes(id)).map((id) => known[id]).filter(matches);
  const others = search.people.filter((m) => !board.memberIds.includes(m.id) && !card.memberIds.includes(m.id));
  const toggle = (id: string) => actions.toggleCardMember(cardId, id);

  return (
    <div className={p.stack}>
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Rechercher une personne…"
        aria-label="Rechercher une personne"
        iconLeft={<Search />}
        data-autofocus
      />
      <div className={p.scroll}>
        <div className={p.stack}>
          {onCard.length > 0 ? (
            <section className={p.group} aria-label="Membres de la carte">
              <span className={p.groupLabel}>Membres de la carte</span>
              <ul className={p.rows}>
                {onCard.map((m) => (
                  <PersonOption key={m.id} person={m} selected disabled={!canEdit} onToggle={() => toggle(m.id)} />
                ))}
              </ul>
            </section>
          ) : null}
          <section className={p.group} aria-label="Membres du tableau">
            <span className={p.groupLabel}>Membres du tableau</span>
            {onBoard.length === 0 ? (
              <p className={p.empty}>{q ? 'Aucun membre du tableau ne correspond.' : 'Tous les membres du tableau sont sur la carte.'}</p>
            ) : (
              <ul className={p.rows}>
                {onBoard.map((m) => (
                  <PersonOption key={m.id} person={m} selected={false} disabled={!canEdit} onToggle={() => toggle(m.id)} />
                ))}
              </ul>
            )}
          </section>
          {others.length > 0 || search.loading ? (
            <section className={p.group} aria-label="Autres personnes">
              <span className={p.groupLabel}>Autres personnes {search.loading ? <Spinner size={12} label="Recherche en cours" /> : null}</span>
              <ul className={p.rows}>
                {others.map((m) => (
                  <PersonOption
                    key={m.id}
                    person={m}
                    selected={false}
                    disabled={!canEdit || !isAdmin}
                    hint={isAdmin ? 'Sera ajouté au tableau' : 'Réservé aux administrateurs'}
                    onToggle={() => toggle(m.id)}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
