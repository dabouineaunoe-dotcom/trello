/**
 * Déclarations du runtime d'artifact claude.ai (contrat 0.2.110), limitées aux capacités que
 * Flowboard utilise : `db`, `user`, `ui`. Source : `describe_capabilities`.
 *
 * Règles à respecter partout (voir ARCHITECTURE.md § Règles de l'artifact) :
 * - `window.claude` ne porte que `use`. `use(nom)` se résout TARD (jamais au premier tick),
 *   vaut `null` quand la capacité est absente (jusqu'à 60 s d'attente), et est mémoïsé.
 * - Les espaces de noms résolus sont gelés : on appelle leurs fonctions, on ne les modifie pas.
 * - Les instantanés (`snap.data()`) sont gelés : toujours travailler sur une copie.
 *
 * Pour ajouter une capacité (ex. `mcp` pour l'agenda), étendre `ClaudeCapabilityMap` par
 * fusion de déclarations dans le fichier qui l'utilise.
 */
export {};

declare global {
  // ------------------------------------------------------------------------------------- db
  type ClaudeDbErrorCode =
    | 'invalid_argument'
    | 'resource_exhausted'
    | 'quota_exceeded'
    | 'unavailable'
    | 'revoked'
    | 'not_granted'
    | 'capability_disabled'
    | 'capability_removed'
    | 'transform_error';

  /** Forme de rejet de toute méthode `db`. Brancher sur `code` ; code inconnu = `unavailable`. */
  interface ClaudeDbError {
    code: ClaudeDbErrorCode | (string & {});
    message: string;
  }

  interface ClaudeSnapshotMetadata {
    /** Vue non confirmée par le magasin (copie d'une visite précédente, coupure réseau…). */
    fromCache: boolean;
    hasPendingWrites: boolean;
  }

  interface ClaudeDocumentSnapshot {
    id: string;
    /** Booléen, pas une méthode. `false` = absent **ou** invisible pour ce lecteur. */
    exists: boolean;
    /** Corps gelé ; `undefined` si `exists` est faux. Même objet tant que le document ne change pas. */
    data(): Record<string, unknown> | undefined;
    metadata: ClaudeSnapshotMetadata;
  }

  interface ClaudeDocumentChange {
    type: 'added' | 'modified' | 'removed';
    doc: ClaudeDocumentSnapshot;
    oldIndex: number;
    newIndex: number;
  }

  interface ClaudeQuerySnapshot {
    docs: ClaudeDocumentSnapshot[];
    size: number;
    empty: boolean;
    docChanges(): ClaudeDocumentChange[];
    metadata: ClaudeSnapshotMetadata;
  }

  type ClaudeUnsubscribe = () => void;

  interface ClaudeDocumentReference {
    id: string;
    path: string;
    get(): Promise<ClaudeDocumentSnapshot>;
    /** Remplace TOUT le document. Une écriture à la fois par document, seulement si ça a changé. */
    set(data: Record<string, unknown>): Promise<void>;
    /** Fusion ; exige que le document existe. */
    update(data: Record<string, unknown>): Promise<void>;
    delete(): Promise<void>;
    acquire(options: { holder: string; ttlMs?: number; data?: Record<string, unknown> }): Promise<{
      acquired: boolean;
      version?: number;
      expiresAt?: string;
      holder?: string;
    }>;
    /** S'abonner UNE fois (jamais dans un rendu). `error` reçoit au plus une erreur terminale. */
    onSnapshot(next: (snap: ClaudeDocumentSnapshot) => void, error?: (e: ClaudeDbError) => void): ClaudeUnsubscribe;
    collection(path: string): ClaudeCollectionReference;
  }

  interface ClaudeQuery {
    where(field: string, op: string, value: unknown): ClaudeQuery;
    orderBy(field: string, dir?: 'asc' | 'desc'): ClaudeQuery;
    limit(n: number): ClaudeQuery;
    get(): Promise<ClaudeQuerySnapshot>;
    onSnapshot(next: (snap: ClaudeQuerySnapshot) => void, error?: (e: ClaudeDbError) => void): ClaudeUnsubscribe;
  }

  interface ClaudeCollectionReference extends ClaudeQuery {
    path: string;
    doc(id?: string): ClaudeDocumentReference;
    add(data: Record<string, unknown>): Promise<ClaudeDocumentReference>;
  }

  /**
   * Magasin de documents. Chemin de document = nombre PAIR de segments (`cards/abc`),
   * collection = impair (`cards`). `doc()`/`collection()` lèvent `TypeError` sur un chemin
   * invalide. Corps : objet JSON ≤ 256 Kio, 32 niveaux ; 25 000 documents par artifact.
   */
  interface ClaudeDb {
    doc(path: string): ClaudeDocumentReference;
    collection(path: string): ClaudeCollectionReference;
  }

  // ----------------------------------------------------------------------------------- user
  /** L'utilisateur courant. Champs `''`/`null` quand indisponibles ; jamais de rejet. */
  interface ClaudeViewer {
    id: string | null;
    name: string;
    avatarUrl: string;
    color: string;
    email: string | null;
    isOwner: boolean;
    canEdit: boolean;
  }

  /** Une personne telle que CE lecteur la voit, MAINTENANT. Ne persister que `id`. */
  interface ClaudeProfile {
    id: string;
    /** `''` si non résoluble : utiliser `||`, pas `??`. */
    name: string;
    avatarUrl: string;
    color: string;
    email: string | null;
    isMe: boolean;
    guest: boolean;
    roles: readonly string[] | null;
  }

  interface ClaudeUser {
    isOwner(): Promise<boolean>;
    canEdit(): Promise<boolean>;
    /** `'data.write'` : peut écrire les documents partagés. `null` = non renseigné (≠ refus). */
    can(capability: string): Promise<boolean | null>;
    me(): Promise<ClaudeViewer>;
    id(): Promise<string | null>;
    profiles(ids: readonly string[] | string, options?: { roles?: boolean }): Promise<Record<string, ClaudeProfile>>;
    name(): Promise<string>;
    avatarUrl(): Promise<string | null>;
    /** Saisie semi-automatique sur l'organisation : 8 résultats au plus ; `search('')` = défaut. */
    search(query: string): Promise<ClaudeProfile[]>;
    email(): Promise<string | null>;
  }

  // ------------------------------------------------------------------------------------- ui
  interface ClaudeUiOptions<State> {
    at?: HTMLElement;
    change(state: State | null): void;
  }
  interface ClaudeUiControl<Patch = { open: boolean }> {
    set(patch: Patch): Promise<void>;
    release(): void;
  }
  interface ClaudeUiShare {
    action: 'share' | 'export' | 'copy' | (string & {});
    access?: 'owner' | 'users' | 'org' | 'public' | (string & {});
    label: string;
    description?: string;
    open: boolean;
    disabled?: string;
    badge?: string;
  }
  interface ClaudeUiComment {
    label: string;
    description?: string;
    open: boolean;
    mode: boolean;
    list: boolean;
    covers: boolean;
    count: number;
    shortcut?: string;
    disabled?: string;
    badge?: string;
    menu?: { label: string; open: boolean };
  }
  interface ClaudeUiPeople {
    faces: { claude?: true; color?: string; name?: string; initials?: string; photo?: string }[];
    total: number;
    label: string;
    open: boolean;
  }
  type ClaudeUiCommentPatch = { open: boolean } | { menu: boolean } | { list: false } | { avoid: Element };

  interface ClaudeUi {
    share(options: ClaudeUiOptions<ClaudeUiShare>): Promise<ClaudeUiControl>;
    comment(
      options: ClaudeUiOptions<ClaudeUiComment> & { caret?: HTMLElement; bar?: HTMLElement },
    ): Promise<ClaudeUiControl<ClaudeUiCommentPatch>>;
    people(options: ClaudeUiOptions<ClaudeUiPeople>): Promise<ClaudeUiControl>;
  }

  // ---------------------------------------------------------------------------------- claude
  interface ClaudeCapabilityMap {
    db: ClaudeDb;
    user: ClaudeUser;
    ui: ClaudeUi;
  }

  interface ClaudeRuntime {
    /** Résout l'espace de noms de la capacité, ou `null` si cette vue ne peut pas l'exécuter. */
    use<K extends keyof ClaudeCapabilityMap>(name: K): Promise<ClaudeCapabilityMap[K] | null>;
  }

  interface Window {
    claude?: ClaudeRuntime;
  }

  namespace React.JSX {
    interface IntrinsicElements {
      /** Rangée d'en-tête de la plateforme (Partager, Commenter, présents) : voir capacité `ui`. */
      'claude-header': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      'claude-share': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      'claude-comment': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      'claude-people': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}
