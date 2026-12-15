import { KEY_PREFIX, type KeyValueStore } from '../kv';
import type { IdentityAdapter, LocalMembersApi, Unsubscribe } from '../types';
import { colorFromId, MEMBER_COLORS } from '@/lib/colors';
import { foldText } from '@/lib/filters';
import { isSafeKey, newId } from '@/lib/ids';
import type { Member, MemberId } from '@/types';

const IDENTITY_KEY = `${KEY_PREFIX}identity`;

interface StoredMember {
  id: MemberId;
  name: string;
  color: string;
  avatarUrl?: string;
}

interface StoredIdentity {
  meId: MemberId;
  members: StoredMember[];
}

function parseStored(raw: string | null): StoredIdentity | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<StoredIdentity>;
    if (!isSafeKey(data.meId) || !Array.isArray(data.members)) return null;
    const members = data.members.filter(
      (m): m is StoredMember => typeof m === 'object' && m !== null && isSafeKey(m.id) && typeof m.name === 'string' && typeof m.color === 'string',
    );
    return { meId: data.meId, members };
  } catch {
    return null;
  }
}

/**
 * Identité autonome : un profil local (« Moi », renommable) et des membres locaux nom + couleur
 * (SPEC §5.6). L'équipe Vues peut y brancher le compte Google : après connexion GIS, appeler
 * `identity.local.update(meId, { name, avatarUrl })`.
 */
export class LocalIdentity implements IdentityAdapter {
  readonly kind = 'local' as const;
  readonly local: LocalMembersApi;
  private state: StoredIdentity;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly kv: KeyValueStore) {
    const stored = parseStored(kv.get(IDENTITY_KEY));
    if (stored && stored.members.some((m) => m.id === stored.meId)) {
      this.state = stored;
    } else {
      const meId = newId();
      this.state = { meId, members: [{ id: meId, name: 'Moi', color: MEMBER_COLORS[0] }] };
      this.save();
    }
    window.addEventListener('storage', (event) => {
      if (event.key !== IDENTITY_KEY) return;
      const next = parseStored(event.newValue);
      if (next) {
        this.state = next;
        this.emit();
      }
    });
    this.local = {
      list: () => this.state.members.map((m) => this.toMember(m)),
      add: ({ name, color }) => {
        const member: StoredMember = {
          id: newId(),
          name: name.trim() || 'Sans nom',
          color: color ?? (MEMBER_COLORS[this.state.members.length % MEMBER_COLORS.length] as string),
        };
        this.commit([...this.state.members, member]);
        return this.toMember(member);
      },
      update: (id, patch) => {
        this.commit(
          this.state.members.map((m) => {
            if (m.id !== id) return m;
            const next: StoredMember = { ...m, name: patch.name?.trim() || m.name, color: patch.color ?? m.color };
            if (patch.avatarUrl === null) delete next.avatarUrl;
            else if (patch.avatarUrl) next.avatarUrl = patch.avatarUrl;
            return next;
          }),
        );
      },
      remove: (id) => {
        if (id !== this.state.meId) this.commit(this.state.members.filter((m) => m.id !== id));
      },
      adopt: (people) => {
        const known = new Set(this.state.members.map((m) => m.id));
        const added = people
          .filter((p) => isSafeKey(p.id) && !known.has(p.id))
          .map((p) => ({ id: p.id, name: p.name || 'Membre importé', color: colorFromId(p.id) }));
        if (added.length > 0) this.commit([...this.state.members, ...added]);
      },
    };
  }

  private toMember(m: StoredMember): Member {
    const member: Member = { id: m.id, name: m.name, color: m.color, isMe: m.id === this.state.meId };
    if (m.avatarUrl) member.avatarUrl = m.avatarUrl;
    return member;
  }

  private save(): void {
    try {
      this.kv.set(IDENTITY_KEY, JSON.stringify(this.state));
    } catch {
      // Stockage plein : l'identité reste valable pour la session.
    }
  }

  private commit(members: StoredMember[]): void {
    this.state = { ...this.state, members };
    this.save();
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  me(): Promise<Member> {
    const me = this.state.members.find((m) => m.id === this.state.meId) as StoredMember;
    return Promise.resolve(this.toMember(me));
  }

  profiles(ids: readonly MemberId[]): Promise<Record<MemberId, Member>> {
    const out: Record<MemberId, Member> = {};
    for (const id of new Set(ids)) {
      const m = this.state.members.find((x) => x.id === id);
      out[id] = m ? this.toMember(m) : { id, name: '', color: colorFromId(id), isMe: false };
    }
    return Promise.resolve(out);
  }

  search(query: string): Promise<Member[]> {
    const q = foldText(query.trim());
    const hits = this.state.members.filter((m) => !q || foldText(m.name).includes(q));
    return Promise.resolve(hits.map((m) => this.toMember(m)));
  }

  canWrite(): Promise<boolean | null> {
    return Promise.resolve(true);
  }

  subscribe(listener: () => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
