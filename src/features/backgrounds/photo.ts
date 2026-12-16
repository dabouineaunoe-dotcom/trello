import { getPlatform, isPlatformReady } from '@/platform';

/** Plafond d'un fond photo (SPEC §12) : 300 Ko. */
export const PHOTO_MAX_BYTES = 300_000;

export const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PHOTO_ACCEPT = PHOTO_MIME_TYPES.join(',');

/**
 * Plafond effectif : la photo vit dans le document du tableau, donc elle suit aussi la limite
 * des fichiers de la plateforme (180 Ko dans l'artifact, où un document est plafonné à 256 Kio).
 */
export function photoByteLimit(): number {
  const platform = isPlatformReady() ? getPlatform().limits.maxAttachmentBytes : PHOTO_MAX_BYTES;
  return Math.min(PHOTO_MAX_BYTES, platform);
}

/** Poids (octets) du contenu d'une data URL base64. */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return 0;
  const payload = dataUrl.slice(comma + 1);
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
}

/** Dimensions réduites pour tenir dans `max` px de grand côté (jamais agrandies). */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max || longest === 0) return { width, height };
  const ratio = max / longest;
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

/** Essais de compression, du plus fidèle au plus léger. */
export const COMPRESSION_STEPS: readonly { max: number; quality: number }[] = [
  { max: 1920, quality: 0.82 },
  { max: 1600, quality: 0.76 },
  { max: 1280, quality: 0.72 },
  { max: 1024, quality: 0.66 },
  { max: 800, quality: 0.6 },
  { max: 640, quality: 0.5 },
];

export type PhotoResult = { ok: true; dataUrl: string; compressed: boolean } | { ok: false; message: string };

export function formatKo(bytes: number): string {
  return `${Math.round(bytes / 1000)} Ko`;
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('lecture')));
    reader.onerror = () => reject(new Error('lecture'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}

/** Réencode l'image en JPEG de plus en plus léger jusqu'à passer sous `limit` ; `null` si impossible. */
async function compress(source: string, limit: number): Promise<string | null> {
  const img = await loadImage(source);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  for (const step of COMPRESSION_STEPS) {
    const size = fitWithin(img.naturalWidth, img.naturalHeight, step.max);
    canvas.width = size.width;
    canvas.height = size.height;
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const out = canvas.toDataURL('image/jpeg', step.quality);
    if (out.startsWith('data:image/jpeg;base64,') && dataUrlBytes(out) <= limit) return out;
  }
  return null;
}

/**
 * Prépare une photo de fond : vérifie le type, lit le fichier et, s'il dépasse `limit`, le réduit
 * et le recompresse en JPEG. Ne rejette jamais ; le message d'erreur est affichable tel quel.
 */
export async function importPhoto(file: File, limit = photoByteLimit()): Promise<PhotoResult> {
  if (!(PHOTO_MIME_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, message: 'Format non pris en charge. Choisissez une image JPEG, PNG ou WebP.' };
  }
  try {
    const original = await readAsDataUrl(file);
    if (file.size <= limit) return { ok: true, dataUrl: original, compressed: false };
    const smaller = await compress(original, limit);
    if (smaller) return { ok: true, dataUrl: smaller, compressed: true };
    return { ok: false, message: `Cette image est trop lourde, même réduite (${formatKo(limit)} au plus). Essayez une image plus petite.` };
  } catch {
    return { ok: false, message: 'Impossible de lire cette image. Vérifiez le fichier et réessayez.' };
  }
}
