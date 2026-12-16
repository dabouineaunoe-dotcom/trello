/**
 * Noms connus des personnes (résolus par `useMembers` / `searchPeople` / l'identité courante),
 * gardés en mémoire pour résoudre les mentions `@nom` dans le store. Jamais persistés.
 */
import type { Member, MemberId } from '@/types';

const names = new Map<MemberId, string>();

/** Mémorise les noms résolus (les noms vides sont ignorés). */
export function rememberPeople(people: Iterable<Pick<Member, 'id' | 'name'>>): void {
  for (const p of people) if (p.id && p.name.trim()) names.set(p.id, p.name.trim());
}

/** Nom connu d'une personne, `''` sinon. */
export function knownName(id: MemberId): string {
  return names.get(id) ?? '';
}

/** Tests. */
export function clearPeopleCache(): void {
  names.clear();
}
