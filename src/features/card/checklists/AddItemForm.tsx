import { Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import styles from './Checklists.module.css';
import { LinkCardButton } from './LinkCardButton';
import { clearItemFormRequest, isItemFormRequested } from '../lib/checklistFocus';
import { useDraft } from '../lib/drafts';
import { cardLinkOnly } from '@/lib/links';
import { actions } from '@/store';
import { Button, IconButton, Textarea } from '@/ui';

/**
 * Ajout rapide d'items (DESIGN § 4.3) : Entrée ajoute et garde le formulaire ouvert, Échap
 * ferme ; le brouillon survit à une perte de focus. Coller plusieurs lignes ajoute un item par ligne.
 * Une ligne qui n'est qu'un lien de carte Flowboard (`#c-…`) devient un élément-carte.
 */
export function AddItemForm({ cardId, checklistId }: { cardId: string; checklistId: string }) {
  // Ouvert d'emblée pour une checklist qui vient d'être créée (AddChecklistPicker).
  const [open, setOpen] = useState(() => isItemFormRequested(checklistId));

  useEffect(() => clearItemFormRequest(checklistId), [checklistId]);
  const [draft, setDraft] = useDraft(`${cardId}:item:${checklistId}`);
  const text = draft ?? '';

  const add = () => {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    for (const line of lines) actions.addCheckItem(cardId, checklistId, line);
    setDraft(undefined);
  };

  if (!open) {
    return (
      <div className={styles.addRow}>
        <Button size="sm" variant="subtle" iconLeft={<Plus />} onClick={() => setOpen(true)}>
          Ajouter un élément
        </Button>
        <LinkCardButton cardId={cardId} checklistId={checklistId} />
      </div>
    );
  }

  return (
    <form
      className={styles.addForm}
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <Textarea
        value={text}
        onChange={(e) => setDraft(e.target.value || undefined)}
        minRows={2}
        maxRows={8}
        placeholder="Ajouter un élément…"
        aria-label="Nouvel élément"
        autoFocus
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            add();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {cardLinkOnly(text) ? <p className={styles.linkHint}>Lien de carte reconnu : l’élément affichera la carte liée.</p> : null}
      <div className={styles.formRow}>
        <Button type="submit" size="sm" variant="primary" disabled={!text.trim()}>
          Ajouter
        </Button>
        <IconButton size="sm" label="Fermer" icon={<X />} onClick={() => setOpen(false)} />
        <LinkCardButton cardId={cardId} checklistId={checklistId} />
      </div>
    </form>
  );
}
