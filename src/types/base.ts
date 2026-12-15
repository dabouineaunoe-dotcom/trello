/** Identifiants et dates (SPEC §4). */

/** Identifiant d'entité : nanoid de 12 caractères `[A-Za-z0-9]` (voir `lib/ids`). */
export type ID = string;
/**
 * Identifiant de personne. Opaque : en artifact c'est la valeur de `user.id()` (`u_…`), en
 * autonome un identifiant local. Ne jamais l'analyser ni l'afficher ; le résoudre avec
 * `useMembers` / `IdentityAdapter.profiles`.
 */
export type MemberId = string;
/** Date-heure ISO 8601 en UTC (`2026-01-31T09:00:00.000Z`). */
export type ISO = string;
