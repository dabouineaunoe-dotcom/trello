import { AlignLeft, Pencil } from 'lucide-react';
import { useState } from 'react';
import styles from './Description.module.css';
import { MarkdownEditor } from './MarkdownEditor';
import { Markdown } from '../Markdown';
import { useDraft } from '../lib/drafts';
import { Section } from '../parts/Section';
import { actions } from '@/store';
import type { Card } from '@/types';
import { Button } from '@/ui';

/**
 * Description Markdown : aperçu rendu, éditeur avec barre d'outils, Enregistrer / Annuler.
 * Le brouillon survit à la fermeture de la fenêtre (il est repris à la réouverture).
 */
export function Description({ card, canEdit }: { card: Card; canEdit: boolean }) {
  const [draft, setDraft] = useDraft(`${card.id}:description`);
  const [editing, setEditing] = useState(draft !== undefined);
  const active = canEdit && editing;

  const start = () => {
    if (draft === undefined) setDraft(card.description);
    setEditing(true);
  };
  const save = () => {
    actions.updateCard(card.id, { description: (draft ?? '').trim() });
    setDraft(undefined);
    setEditing(false);
  };
  const cancel = () => {
    setDraft(undefined);
    setEditing(false);
  };

  return (
    <Section
      icon={<AlignLeft />}
      title="Description"
      actions={
        canEdit && !active && card.description ? (
          <Button size="sm" variant="subtle" iconLeft={<Pencil />} onClick={start}>
            Modifier
          </Button>
        ) : null
      }
    >
      {active ? (
        <MarkdownEditor
          value={draft ?? ''}
          onChange={setDraft}
          onSave={save}
          onCancel={cancel}
          ariaLabel="Description de la carte"
          placeholder="Ajoutez une description plus détaillée… (Markdown : **gras**, listes, liens https://)"
          minRows={6}
        />
      ) : card.description ? (
        <Markdown source={card.description} />
      ) : canEdit ? (
        <button type="button" className={styles.empty} onClick={start}>
          Ajouter une description plus détaillée…
        </button>
      ) : (
        <p className={styles.emptyStatic}>Aucune description pour l’instant.</p>
      )}
      {!active && draft !== undefined && canEdit ? (
        <p className={styles.draft}>
          Brouillon non enregistré.{' '}
          <button type="button" className={styles.draftLink} onClick={start}>
            Reprendre
          </button>
        </p>
      ) : null}
    </Section>
  );
}
