import { attachErrorMessage, checkFile, readAsDataUrl } from './files';
import { getPlatform, isPlatformReady } from '@/platform';
import { actions } from '@/store';

/** Taille maximale d'un fichier joint sur la plateforme courante. */
export function maxAttachmentBytes(): number {
  return isPlatformReady() ? getPlatform().limits.maxAttachmentBytes : 300_000;
}

/**
 * Lit un fichier choisi ou déposé et le joint à la carte. Renvoie l'id de la pièce jointe, ou
 * un message d'erreur affichable.
 */
export async function uploadFile(cardId: string, file: File): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const problem = checkFile(file, maxAttachmentBytes());
  if (problem) return { ok: false, message: problem };
  let dataUrl: string;
  try {
    dataUrl = await readAsDataUrl(file);
  } catch {
    return { ok: false, message: 'Ce fichier n’a pas pu être lu. Réessayez avec un autre fichier.' };
  }
  const result = actions.addFileAttachment(cardId, { name: file.name, mime: file.type, bytes: file.size, dataUrl });
  const message = attachErrorMessage(result);
  return result?.ok ? { ok: true, id: result.id } : { ok: false, message: message ?? 'Pièce jointe impossible.' };
}
