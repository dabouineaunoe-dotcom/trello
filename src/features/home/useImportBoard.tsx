import { useRef, useState } from 'react';
import { navigate } from '@/app/router';
import { actions } from '@/store';
import { toast } from '@/ui';

/** Taille maximale d'un export accepté à l'import. */
export const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

/** Contrôle d'un fichier choisi ou déposé, avant lecture ; message d'erreur ou `null`. */
export function importFileError(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  if (!/\.json$/i.test(file.name) && !/json/i.test(file.type)) return 'Choisissez un fichier .json : export Trello ou Flowboard.';
  if (file.size > MAX_IMPORT_BYTES) return 'Ce fichier est trop volumineux (25 Mo au plus).';
  if (file.size === 0) return 'Ce fichier est vide.';
  return null;
}

/**
 * Import d'un export JSON (Trello ou Flowboard) : fichier choisi (`choose()`) ou déposé
 * (`importFile`). Crée le tableau complet et l'ouvre.
 */
export function useImportBoard() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const importFile = async (file: File) => {
    const error = importFileError(file);
    if (error) {
      toast.error(error);
      return;
    }
    setBusy(true);
    try {
      const result = await actions.importFromJson(await file.text());
      if (result.ok) {
        toast.success('Tableau importé');
        navigate({ name: 'board', boardId: result.boardId });
      } else toast.error(result.message);
    } catch {
      toast.error('Ce fichier n’a pas pu être lu. Réessayez ou choisissez un autre export.');
    } finally {
      setBusy(false);
    }
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept=".json,application/json"
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) void importFile(file);
      }}
    />
  );

  return { choose: () => inputRef.current?.click(), importFile, input, busy };
}
