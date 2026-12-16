/**
 * Mentions `@nom` (SPEC §9) dans les commentaires et descriptions : analyse et autocomplétion.
 * Les données ne stockent que du texte ; la résolution nom → id se fait contre une liste de
 * candidats (membres du tableau dont le nom est connu). Comparaison sans casse ni accents.
 */
import type { MemberId } from '@/types';

export interface MentionCandidate {
  id: MemberId;
  name: string;
}

function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Caractère qui peut précéder `@` (début, espace, ponctuation ouvrante). */
const BEFORE_AT = /[\s([{"'«>]/;
/** Caractère qui peut suivre un nom mentionné. */
const AFTER_NAME = /[\s.,;:!?)\]}"'»<]/;

/**
 * Ids des candidats mentionnés dans `text` (`@Alice Martin`, `@alice`, `@Alice,`). Pour chaque
 * `@`, le nom de candidat le plus long qui correspond l'emporte. Sans doublon, dans l'ordre.
 * Les mentions dans les blocs de code ne sont pas exclues (texte libre).
 */
export function parseMentions(text: string, candidates: readonly MentionCandidate[]): MemberId[] {
  const named = candidates
    .filter((c) => c.name.trim())
    .map((c) => ({ id: c.id, folded: fold(c.name.trim()) }))
    .sort((a, b) => b.folded.length - a.folded.length);
  if (named.length === 0 || !text.includes('@')) return [];
  const folded = fold(text);
  const out: MemberId[] = [];
  for (let i = folded.indexOf('@'); i !== -1; i = folded.indexOf('@', i + 1)) {
    if (i > 0 && !BEFORE_AT.test(folded[i - 1] as string)) continue;
    const rest = folded.slice(i + 1);
    const hit = named.find((c) => rest.startsWith(c.folded) && (rest.length === c.folded.length || AFTER_NAME.test(rest[c.folded.length] as string)));
    if (hit && !out.includes(hit.id)) out.push(hit.id);
  }
  return out;
}

export interface MentionQuery {
  /** Texte tapé après `@` (peut être vide). */
  query: string;
  /** Index du `@` dans le texte. */
  start: number;
}

/**
 * Mention en cours de saisie au curseur (`caret`) : `@` en début de mot suivi d'au plus 40
 * caractères sans retour à la ligne, et au plus 2 espaces (prénom nom). `null` sinon.
 */
export function mentionQueryAt(text: string, caret: number): MentionQuery | null {
  const before = text.slice(0, Math.max(0, Math.min(caret, text.length)));
  const at = before.lastIndexOf('@');
  if (at === -1) return null;
  if (at > 0 && !BEFORE_AT.test(before[at - 1] as string)) return null;
  const query = before.slice(at + 1);
  if (query.length > 40 || /[\n@]/.test(query) || (query.match(/ /g)?.length ?? 0) > 2 || query.startsWith(' ')) return null;
  return { query, start: at };
}

/** Candidats correspondant à la saisie (début du nom ou d'un mot du nom), triés, `limit` au plus. */
export function filterMentionCandidates<T extends MentionCandidate>(candidates: readonly T[], query: string, limit = 8): T[] {
  const q = fold(query.trim());
  const scored: { c: T; score: number }[] = [];
  for (const c of candidates) {
    const name = fold(c.name.trim());
    if (!name) continue;
    let score = -1;
    if (!q) score = 1;
    else if (name.startsWith(q)) score = 3;
    else if (name.split(/\s+/).some((w) => w.startsWith(q))) score = 2;
    else if (name.includes(q)) score = 1;
    if (score > 0) scored.push({ c, score });
  }
  scored.sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name, 'fr', { sensitivity: 'base' }));
  return scored.slice(0, limit).map((s) => s.c);
}

/**
 * Remplace la saisie `@que…` (de `query.start` au curseur) par `@Nom ` ; renvoie le texte et la
 * nouvelle position du curseur.
 */
export function insertMention(text: string, query: MentionQuery, caret: number, name: string): { text: string; caret: number } {
  const insert = `@${name.trim()} `;
  const next = text.slice(0, query.start) + insert + text.slice(caret).replace(/^ /, '');
  return { text: next, caret: query.start + insert.length };
}
