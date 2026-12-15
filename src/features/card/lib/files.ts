import type { AttachResult } from '@/store';
import { ATTACHMENT_MIME_TYPES } from '@/store';

/** « 12 Ko », « 1,4 Mo ». */
export function formatBytes(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
}

export const ACCEPTED_FILES = ATTACHMENT_MIME_TYPES.join(',');

/** Message d'erreur avant lecture (type, taille), ou `null` si le fichier est acceptable. */
export function checkFile(file: { type: string; size: number }, maxBytes: number): string | null {
  if (!(ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
    return 'Seules les images (PNG, JPEG, GIF, WebP) et les PDF peuvent être joints.';
  }
  if (file.size > maxBytes) return `Ce fichier dépasse la limite de ${formatBytes(maxBytes)}. Choisissez un fichier plus léger.`;
  return null;
}

export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('lecture')));
    reader.onerror = () => reject(reader.error ?? new Error('lecture'));
    reader.readAsDataURL(file);
  });
}

/** Message lisible pour un refus de pièce jointe. */
export function attachErrorMessage(result: AttachResult | undefined): string | null {
  if (!result) return 'Pièce jointe impossible : la page est en lecture seule.';
  if (result.ok) return null;
  switch (result.reason) {
    case 'bad_url':
      return 'Saisissez une adresse complète commençant par https://.';
    case 'too_large':
      return 'Ce fichier est trop volumineux.';
    case 'bad_type':
      return 'Seules les images et les PDF peuvent être joints.';
    case 'duplicate':
      return 'Cet élément est déjà joint à la carte.';
    case 'missing':
      return 'Élément introuvable : il a peut-être été supprimé.';
    default:
      return 'Vous n’avez pas le droit de modifier cette carte.';
  }
}

export function hostOf(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
