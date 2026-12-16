import type { CalendarAdapter } from './calendar/types';
import type { CollectionMap, CollectionName, Member, MemberId, UserPrefs } from '@/types';

export type PlatformKind = 'artifact' | 'standalone';
export type Unsubscribe = () => void;

// ------------------------------------------------------------------------------------ stockage

export type StorageErrorCode =
  /** Écriture refusée (droits insuffisants ou document invalide). Réessayer est inutile. */
  | 'denied'
  /** Quota atteint (documents, taille de la base, ou localStorage plein). */
  | 'quota'
  /** Document trop volumineux (> 256 Kio en artifact). */
  | 'too_large'
  /** Condition passagère ; l'adaptateur a déjà réessayé une fois. */
  | 'unavailable'
  /** Le magasin a été retiré à cette vue : terminal pour ce chargement de page. */
  | 'revoked'
  | 'unknown';

export class StorageError extends Error {
  readonly code: StorageErrorCode;
  constructor(code: StorageErrorCode, message: string) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
  }
}

export interface CollectionSnapshot<C extends CollectionName> {
  /** Contenu complet de la collection, assaini. Une entité inchangée garde la même référence. */
  entities: CollectionMap[C][];
  /** `true` : vue non confirmée (cache) ; un instantané définitif suivra de lui-même. */
  fromCache: boolean;
}

export interface PrefsSnapshot {
  /** `null` : aucune préférence enregistrée. */
  prefs: UserPrefs | null;
  fromCache: boolean;
}

/**
 * Persistance par collection (SPEC §4). Deux implémentations à l'interface identique :
 * `db` de l'artifact (partagée, temps réel) et `localStorage` (autonome).
 *
 * Contrat :
 * - un document par entité, clé = `entity.id` ;
 * - `put` remplace le document entier ; l'appelant garantit UNE écriture à la fois par document
 *   (c'est le rôle de la file d'écriture du store) et n'écrit que ce qui a changé ;
 * - `subscribe` est appelé une seule fois par collection, pour toute la vie de la page ;
 * - les rejets sont toujours des `StorageError`.
 */
export interface StorageAdapter {
  /** `shared` : base de l'artifact · `local` : localStorage · `memory` : rien n'est conservé. */
  readonly kind: 'shared' | 'local' | 'memory';
  /** Lecture ponctuelle d'une collection. */
  load<C extends CollectionName>(collection: C): Promise<CollectionMap[C][]>;
  /** Abonnement : premier instantané dès que le magasin répond, puis à chaque changement. */
  subscribe<C extends CollectionName>(
    collection: C,
    onData: (snapshot: CollectionSnapshot<C>) => void,
    onError: (error: StorageError) => void,
  ): Unsubscribe;
  put<C extends CollectionName>(collection: C, entity: CollectionMap[C]): Promise<void>;
  remove(collection: CollectionName, id: string): Promise<void>;
  /** Préférences privées de l'utilisateur courant. */
  subscribePrefs(onData: (snapshot: PrefsSnapshot) => void, onError: (error: StorageError) => void): Unsubscribe;
  savePrefs(prefs: UserPrefs): Promise<void>;
}

// ------------------------------------------------------------------------------------ identité

/** Gestion des membres locaux (mode autonome uniquement). */
export interface LocalMembersApi {
  list(): Member[];
  add(input: { name: string; color?: string }): Member;
  update(id: MemberId, patch: { name?: string; color?: string; avatarUrl?: string | null }): void;
  remove(id: MemberId): void;
  /** Enregistre des personnes venues d'un import (ids `imp_…`) comme membres locaux. */
  adopt(people: { id: MemberId; name: string }[]): void;
}

/**
 * Qui regarde, et qui sont les personnes citées par les données (SPEC §5.6 Membres).
 * Aucune méthode ne rejette. On ne persiste QUE des ids : les noms se résolvent au rendu
 * (`useMembers`), ils diffèrent selon le lecteur et se périment.
 */
export interface IdentityAdapter {
  readonly kind: 'artifact' | 'local';
  /** L'utilisateur courant. `id` vaut `''` s'il n'a pas d'identité ici. */
  me(): Promise<Member>;
  /** Une entrée par id demandé ; non résolu = `name: ''` + couleur stable. */
  profiles(ids: readonly MemberId[]): Promise<Record<MemberId, Member>>;
  /** Personnes proposées pour un sélecteur de membres ; `''` = jeu par défaut. */
  search(query: string): Promise<Member[]>;
  /**
   * v2 : adresse e-mail de l'utilisateur courant (alertes e-mail, SPEC §9), `null` si inconnue.
   * En artifact, exige le scope `email` dans la déclaration `user`. Facultatif.
   */
  email?(): Promise<string | null>;
  /** Peut-il modifier les données partagées ? `null` = inconnu (laisser faire, un refus tranchera). */
  canWrite(): Promise<boolean | null>;
  /** Notifie quand des profils ont pu changer (édition d'un membre local, connexion). */
  subscribe(listener: () => void): Unsubscribe;
  /** Présent uniquement en mode autonome. */
  readonly local?: LocalMembersApi;
}

// ---------------------------------------------------------------------------------- plateforme

export interface PlatformLimits {
  /** Taille maximale d'un fichier joint, en octets (avant encodage base64). */
  maxAttachmentBytes: number;
  /** Nombre d'entrées d'activité conservées par tableau. */
  maxActivityPerBoard: number;
}

export interface Platform {
  kind: PlatformKind;
  storage: StorageAdapter;
  identity: IdentityAdapter;
  calendar: CalendarAdapter;
  limits: PlatformLimits;
}
