/** Vrai pour une adresse absolue `https://` (seuls liens sortants autorisés, SPEC §1). */
export function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}
