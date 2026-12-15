import { customAlphabet } from 'nanoid';
import type { ID } from '@/types';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const generate = customAlphabet(ALPHABET, 12);
const ID_PATTERN = /^[A-Za-z0-9]{12}$/;

/** Nouvel identifiant d'entité : 12 caractères `[A-Za-z0-9]` (sûr dans un hash et un chemin `db`). */
export function newId(): ID {
  return generate();
}

/** Vrai si `value` a la forme d'un identifiant Flowboard. */
export function isId(value: unknown): value is ID {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

/**
 * Vrai si `value` peut servir de segment de chemin `db` (ids d'entités, mais aussi ids opaques
 * de personnes) : lettres, chiffres et `_ - . ~ : @ +`, 200 octets au plus.
 */
export function isSafeKey(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 200 &&
    /^[A-Za-z0-9_\-.~:@+]+$/.test(value) &&
    value !== '.' &&
    value !== '..'
  );
}
