import { Check, Copy } from 'lucide-react';
import { useMemo, useState } from 'react';
import s from './sections.module.css';
import { actions } from '@/store';
import type { Board } from '@/types';
import { Button, Textarea, toast } from '@/ui';

/**
 * Export JSON du tableau (SPEC §5.1) : affiché dans une zone de texte avec « Copier »
 * (aucun téléchargement dans l'artifact ; presse-papiers seulement au clic).
 */
export function ExportSection({ board }: { board: Board }) {
  const json = useMemo(() => actions.exportBoard(board.id) ?? '', [board]);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      toast.success('Export copié dans le presse-papiers');
    } catch {
      toast.error('Copie impossible : sélectionnez le texte et copiez-le manuellement.');
    }
  };

  return (
    <div className={s.section}>
      <p className={s.text}>
        Ce JSON contient tout le tableau (listes, cartes, pièces jointes). Collez-le dans un fichier pour le conserver ; il peut être réimporté depuis l’accueil.
      </p>
      <Textarea className={s.mono} aria-label="Export JSON du tableau" readOnly minRows={10} maxRows={18} value={json} onFocus={(e) => e.currentTarget.select()} spellCheck={false} />
      <p className={s.itemMeta}>{(json.length / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Ko</p>
      <Button variant="primary" iconLeft={copied ? <Check /> : <Copy />} fullWidth onClick={() => void copy()}>
        {copied ? 'Copié' : 'Copier'}
      </Button>
    </div>
  );
}
