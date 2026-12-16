import { useEffect, useMemo, useState } from 'react';
import { useStore } from './store';
import { rememberPeople } from './v2/peopleCache';
import { colorFromId } from '@/lib/colors';
import { getPlatform, isPlatformReady } from '@/platform';
import type { Member, MemberId } from '@/types';

/**
 * Résolution des personnes (SPEC §5.6 Membres). Les données ne stockent que des ids ; les noms
 * et avatars se résolvent AU RENDU, à chaque fois (ils diffèrent selon le lecteur et se
 * périment). Afficher `member.name || 'Quelqu’un'` : un nom non résolu vaut `''`.
 */

function unresolved(id: MemberId, meId: MemberId): Member {
  return { id, name: '', color: colorFromId(id), isMe: id !== '' && id === meId };
}

/**
 * Profils des personnes citées. Renvoie immédiatement une entrée par id (non résolue au départ),
 * puis les profils réels dès que l'adaptateur d'identité répond ; se met à jour quand des profils
 * changent (membres locaux renommés…).
 * @example const people = useMembers(card.memberIds); people[id]?.name || 'Quelqu’un'
 */
export function useMembers(ids: readonly MemberId[]): Record<MemberId, Member> {
  const me = useStore((s) => s.me);
  const key = [...new Set(ids)].sort().join('|');
  const [resolved, setResolved] = useState<Record<MemberId, Member>>({});
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!isPlatformReady()) return undefined;
    return getPlatform().identity.subscribe(() => setVersion((v) => v + 1));
  }, []);

  useEffect(() => {
    if (!key || !isPlatformReady()) return undefined;
    let active = true;
    void getPlatform()
      .identity.profiles(key.split('|'))
      .then((profiles) => {
        rememberPeople(Object.values(profiles));
        if (active) setResolved((prev) => ({ ...prev, ...profiles }));
      });
    return () => {
      active = false;
    };
  }, [key, version]);

  return useMemo(() => {
    const out: Record<MemberId, Member> = {};
    if (!key) return out;
    for (const id of key.split('|')) {
      out[id] = id === me.id ? me : (resolved[id] ?? unresolved(id, me.id));
    }
    return out;
  }, [key, resolved, me]);
}

/**
 * Personnes proposées dans un sélecteur de membres : en artifact, l'organisation
 * (`user.search`, 8 résultats au plus, `''` = jeu par défaut à appeler au focus) ; en autonome,
 * les membres locaux. Ne rejette jamais.
 */
export async function searchPeople(query: string): Promise<Member[]> {
  if (!isPlatformReady()) return [];
  try {
    const people = await getPlatform().identity.search(query);
    rememberPeople(people);
    return people;
  } catch {
    return [];
  }
}
