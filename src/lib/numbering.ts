/**
 * Numéros de cartes et préfixes de tableaux (SPEC §11) : `Board.key` + `Card.number` → `K4L-12`.
 *
 * Compatibilité : les documents anciens n'ont ni `key` ni `number`. Le store les DÉRIVE en
 * mémoire (`deriveBoardKeys`, `deriveCardNumbers`) de façon déterministe — même résultat sur
 * chaque poste pour un même contenu de la base, quel que soit l'ordre d'arrivée — sans rien
 * écrire. Une valeur dérivée est enregistrée naturellement à la prochaine modification de
 * l'entité (le document écrit est l'objet en mémoire). Les valeurs dérivées sont repérées par
 * identité d'objet (`WeakSet`) : un objet modifié par une action devient « explicite ».
 */
import type { Board, Card, ID } from '@/types';

export const BOARD_KEY = /^[A-Z][A-Z0-9]{1,5}$/;

export function isBoardKey(value: unknown): value is string {
  return typeof value === 'string' && BOARD_KEY.test(value);
}

/** Majuscules ASCII sans accents. */
function asciiUpper(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();
}

/**
 * Préfixe proposé pour un titre : initiales des mots (2 à 4), sinon les premières lettres du mot
 * (3) ; toujours `[A-Z][A-Z0-9]{1,5}`. « Suivi des correctifs » → `SDC`, « Kanban » → `KAN`.
 */
export function boardKeyFromTitle(title: string): string {
  const words = asciiUpper(title)
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  let key = '';
  if (words.length >= 2) key = words.map((w) => w[0]).join('').slice(0, 4);
  else if (words[0]) key = words[0].slice(0, 3);
  key = key.replace(/^[0-9]+/, '');
  if (key.length < 2) key = (key + 'FB').slice(0, 2);
  return key.slice(0, 6);
}

/** Rend `base` unique parmi `used` en ajoutant un chiffre (`SDC`, `SDC2`, …), 6 caractères au plus. */
export function uniqueKey(base: string, used: ReadonlySet<string>): string {
  if (!used.has(base)) return base;
  for (let i = 2; i < 10_000; i += 1) {
    const suffix = String(i);
    const candidate = base.slice(0, 6 - suffix.length) + suffix;
    if (!used.has(candidate)) return candidate;
  }
  return base;
}

const derivedKeys = new WeakSet<Board>();
const derivedNumbers = new WeakSet<Card>();

/** Vrai si le préfixe de ce tableau est dérivé (pas encore enregistré). */
export function isDerivedKey(board: Board): boolean {
  return derivedKeys.has(board);
}
/** Vrai si le numéro de cette carte est dérivé (pas encore enregistré). */
export function isDerivedNumber(card: Card): boolean {
  return derivedNumbers.has(card);
}

function byCreation(a: { createdAt: string; id: string }, b: { createdAt: string; id: string }): number {
  return a.createdAt === b.createdAt ? (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : a.createdAt < b.createdAt ? -1 : 1;
}

/**
 * Complète `key` sur les tableaux qui n'en ont pas d'enregistré. Renvoie la même table si rien
 * ne change (références stables), sinon une copie où seuls les tableaux concernés sont neufs.
 */
export function deriveBoardKeys(boards: Record<ID, Board>): Record<ID, Board> {
  const used = new Set<string>();
  const pending: Board[] = [];
  for (const b of Object.values(boards)) {
    if (b.key && !derivedKeys.has(b)) used.add(b.key);
    else pending.push(b);
  }
  if (pending.length === 0) return boards;
  pending.sort(byCreation);
  let out: Record<ID, Board> | null = null;
  for (const b of pending) {
    const key = uniqueKey(boardKeyFromTitle(b.title), used);
    used.add(key);
    if (b.key === key) continue;
    const { key: _old, ...rest } = b;
    const next: Board = { ...rest, key };
    derivedKeys.add(next);
    out ??= { ...boards };
    out[b.id] = next;
  }
  return out ?? boards;
}

/**
 * Complète `number` sur les cartes qui n'en ont pas d'enregistré : par tableau, dans l'ordre
 * (création, id), les plus petits entiers ≥ 1 non pris par un numéro enregistré.
 */
export function deriveCardNumbers(cards: Record<ID, Card>): Record<ID, Card> {
  const used = new Map<ID, Set<number>>();
  const pending = new Map<ID, Card[]>();
  for (const c of Object.values(cards)) {
    if (c.number !== undefined && !derivedNumbers.has(c)) {
      let set = used.get(c.boardId);
      if (!set) used.set(c.boardId, (set = new Set()));
      set.add(c.number);
    } else {
      const list = pending.get(c.boardId);
      if (list) list.push(c);
      else pending.set(c.boardId, [c]);
    }
  }
  if (pending.size === 0) return cards;
  let out: Record<ID, Card> | null = null;
  for (const [boardId, list] of pending) {
    const taken = used.get(boardId) ?? new Set<number>();
    list.sort(byCreation);
    let n = 0;
    for (const card of list) {
      do n += 1;
      while (taken.has(n));
      if (card.number === n) continue;
      const next: Card = { ...card, number: n };
      derivedNumbers.add(next);
      out ??= { ...cards };
      out[card.id] = next;
    }
  }
  return out ?? cards;
}

/** Prochain numéro libre d'un tableau (max + 1, numéros dérivés compris). */
export function nextCardNumber(cards: Iterable<Card>, boardId: ID): number {
  let max = 0;
  for (const c of cards) if (c.boardId === boardId && c.number !== undefined && c.number > max) max = c.number;
  return max + 1;
}

/** `K4L-12`. */
export function formatCardRef(key: string, number: number): string {
  return `${key}-${number}`;
}

export interface CardRef {
  key: string;
  number: number;
}

const REF_IN_TEXT = /(?<![A-Za-z0-9])([A-Z][A-Z0-9]{1,5})-(\d{1,6})(?![A-Za-z0-9])/g;

/** Références `KEY-n` présentes dans un texte (titre de PR, branche `feat/K4L-12-x`, message de commit). */
export function parseCardRefs(text: string): CardRef[] {
  const out: CardRef[] = [];
  const seen = new Set<string>();
  for (const m of text.matchAll(REF_IN_TEXT)) {
    const key = m[1] as string;
    const number = Number(m[2]);
    const id = `${key}-${number}`;
    if (number > 0 && !seen.has(id)) {
      seen.add(id);
      out.push({ key, number });
    }
  }
  return out;
}

/** Une seule référence `KEY-n` (saisie exacte, insensible à la casse) ou `null`. */
export function parseCardRef(input: string): CardRef | null {
  const m = /^\s*([A-Za-z][A-Za-z0-9]{1,5})-(\d{1,6})\s*$/.exec(input);
  if (!m) return null;
  const number = Number(m[2]);
  return number > 0 ? { key: (m[1] as string).toUpperCase(), number } : null;
}
