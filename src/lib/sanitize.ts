/** Primitives d'assainissement des données non fiables (voir `normalize`). Aucune ne lève. */
import { parseDate } from './dates';
import { isSafeKey } from './ids';
import type { ISO } from '@/types';

export type Raw = Record<string, unknown>;

export function isObject(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}
export function bool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}
export function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
export function key(value: unknown): string | null {
  return isSafeKey(value) ? value : null;
}
export function iso(value: unknown): ISO | undefined {
  return typeof value === 'string' && parseDate(value) ? value : undefined;
}
export function isoOr(value: unknown, fallback: ISO): ISO {
  return iso(value) ?? fallback;
}
export function list<T>(value: unknown, map: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const item of value) {
    const mapped = map(item);
    if (mapped !== null) out.push(mapped);
  }
  return out;
}
export function keys(value: unknown): string[] {
  return [...new Set(list(value, key))];
}
export function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

export const EPOCH: ISO = '1970-01-01T00:00:00.000Z';

