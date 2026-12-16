import type { IdentityAdapter, Unsubscribe } from '../types';
import { colorFromId } from '@/lib/colors';
import { isSafeKey } from '@/lib/ids';
import type { Member, MemberId } from '@/types';

function unresolved(id: MemberId): Member {
  return { id, name: '', color: colorFromId(id), isMe: false };
}

function fromProfile(p: ClaudeProfile): Member {
  return { id: p.id, name: p.name, avatarUrl: p.avatarUrl, color: p.color || colorFromId(p.id), isMe: p.isMe };
}

/**
 * Identité sur la capacité `user` de l'artifact. `user` peut être `null` (pas de lecteur
 * identifié) : toutes les lectures renvoient alors les valeurs « absentes ».
 * On n'écrit jamais un nom ou un avatar dans la base : seulement des ids.
 */
export class ArtifactIdentity implements IdentityAdapter {
  readonly kind = 'artifact' as const;

  constructor(private readonly user: ClaudeUser | null) {}

  async me(): Promise<Member> {
    if (!this.user) return { id: '', name: '', color: colorFromId('anonyme'), isMe: true };
    const viewer = await this.user.me();
    return {
      id: viewer.id ?? '',
      name: viewer.name,
      avatarUrl: viewer.avatarUrl,
      color: viewer.color || colorFromId(viewer.id ?? 'anonyme'),
      isMe: true,
    };
  }

  async profiles(ids: readonly MemberId[]): Promise<Record<MemberId, Member>> {
    const out: Record<MemberId, Member> = {};
    const unique = [...new Set(ids)].filter(isSafeKey);
    for (const id of unique) out[id] = unresolved(id);
    if (!this.user || unique.length === 0) return out;
    // Mis en cache et regroupé par la plateforme : l'appeler à chaque rendu est voulu.
    const profiles = await this.user.profiles(unique);
    for (const id of unique) {
      const p = profiles[id];
      if (p) out[id] = fromProfile(p);
    }
    return out;
  }

  async search(query: string): Promise<Member[]> {
    if (!this.user) return [];
    return (await this.user.search(query)).map(fromProfile);
  }

  /** Exige `user: { scopes: ['profile', 'email'] }` dans la déclaration ; sinon `null`. */
  async email(): Promise<string | null> {
    if (!this.user) return null;
    try {
      const viewer = await this.user.me();
      return viewer.email || (await this.user.email()) || null;
    } catch {
      return null;
    }
  }

  async canWrite(): Promise<boolean | null> {
    if (!this.user) return null;
    return this.user.can('data.write');
  }

  subscribe(_listener: () => void): Unsubscribe {
    return () => undefined;
  }
}
