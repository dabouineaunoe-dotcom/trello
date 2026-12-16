/**
 * GitHub (SPEC §11) : analyse d'URL github.com (https uniquement), dépôts `owner/repo`.
 * Sans dépendance ni accès réseau : la page n'a pas accès à GitHub, la tâche planifiée remplit
 * l'état (titre, état, revues, CI).
 */
import type { GitHubLinkKind } from '@/types';

export interface ParsedGithubUrl {
  kind: GitHubLinkKind;
  /** `owner/repo`. */
  repo: string;
  number?: number;
  /** Branche ou SHA. */
  ref?: string;
  /** URL canonique (sans requête ni ancre). */
  url: string;
}

const NAME = /^[A-Za-z0-9_.-]{1,100}$/;
const REPO = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9_.-]{1,100}$/;

/** `owner/repo` valide (forme GitHub), insensible aux espaces autour. */
export function isGithubRepo(value: unknown): value is string {
  return typeof value === 'string' && REPO.test(value) && !value.endsWith('/.') && !value.endsWith('/..');
}

/** Normalise une saisie de dépôt (`owner/repo`, URL https du dépôt, suffixe `.git`) ou `null`. */
export function parseGithubRepo(input: string): string | null {
  let text = input.trim();
  const fromUrl = parseGithubUrl(text);
  if (fromUrl) return fromUrl.repo;
  const m = /^https:\/\/github\.com\/([^/?#]+)\/([^/?#]+?)(?:\.git)?\/?$/.exec(text);
  if (m) text = `${m[1]}/${m[2]}`;
  text = text.replace(/\.git$/, '');
  return isGithubRepo(text) ? text : null;
}

/**
 * Analyse une URL GitHub : PR (`/pull/12`), issue (`/issues/3`), branche (`/tree/<branche>`),
 * commit (`/commit/<sha>`). `https://github.com` uniquement ; toute autre forme → `null`.
 */
export function parseGithubUrl(input: string): ParsedGithubUrl | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || (url.hostname !== 'github.com' && url.hostname !== 'www.github.com')) return null;
  if (url.username || url.password || url.port) return null;
  const parts = url.pathname.split('/').filter(Boolean).map((p) => decodeURIComponentSafe(p));
  const [owner, name, section, ...rest] = parts;
  if (!owner || !name || !section) return null;
  const repo = `${owner}/${name}`;
  if (!isGithubRepo(repo)) return null;
  const base = `https://github.com/${repo}`;
  const first = rest[0];
  if ((section === 'pull' || section === 'issues') && first && /^\d{1,9}$/.test(first)) {
    const number = Number(first);
    const kind: GitHubLinkKind = section === 'pull' ? 'pr' : 'issue';
    return { kind, repo, number, url: `${base}/${section}/${number}` };
  }
  if (section === 'commit' && first && /^[0-9a-f]{7,40}$/i.test(first)) {
    return { kind: 'commit', repo, ref: first.toLowerCase(), url: `${base}/commit/${first.toLowerCase()}` };
  }
  if (section === 'tree' && rest.length > 0) {
    const branch = rest.join('/');
    if (!rest.every((seg) => NAME.test(seg))) return null;
    return { kind: 'branch', repo, ref: branch, url: `${base}/tree/${rest.map(encodeURIComponent).join('/')}` };
  }
  return null;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Libellé court : `owner/repo#12`, `owner/repo@abc1234`, `owner/repo:branche`. */
export function githubLinkLabel(link: { repo: string; number?: number; ref?: string; kind: GitHubLinkKind }): string {
  if (link.number !== undefined) return `${link.repo}#${link.number}`;
  if (link.kind === 'commit' && link.ref) return `${link.repo}@${link.ref.slice(0, 7)}`;
  return link.ref ? `${link.repo}:${link.ref}` : link.repo;
}
