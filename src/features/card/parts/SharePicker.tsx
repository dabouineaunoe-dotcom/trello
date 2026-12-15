import { Check, Copy } from 'lucide-react';
import { useRef, useState } from 'react';
import p from '../pickers/pickers.module.css';
import { cardHash, shareUrl } from '@/lib/links';
import { Button, Input, toast } from '@/ui';

/** Partager : lien de la carte, copié dans le presse-papiers (repli : champ sélectionnable). */
export function SharePicker({ cardId }: { cardId: string; onClose: () => void }) {
  const url = shareUrl(cardHash(cardId));
  const field = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
      toast.success('Lien copié');
    } catch {
      setState('failed');
      field.current?.focus();
      field.current?.select();
    }
  };

  return (
    <div className={p.stack}>
      <Input
        ref={field}
        label="Lien de la carte"
        value={url}
        readOnly
        onFocus={(e) => e.target.select()}
        hint={state === 'failed' ? 'Copie automatique impossible : le lien est sélectionné, copiez-le avec Ctrl + C (⌘ + C).' : 'Les personnes qui ont accès au tableau pourront ouvrir la carte.'}
      />
      <Button variant="primary" fullWidth iconLeft={state === 'copied' ? <Check /> : <Copy />} onClick={() => void copy()}>
        {state === 'copied' ? 'Lien copié' : 'Copier le lien'}
      </Button>
    </div>
  );
}
