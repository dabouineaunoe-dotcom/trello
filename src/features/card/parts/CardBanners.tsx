import { Archive, LayoutTemplate } from 'lucide-react';
import { useState } from 'react';
import styles from './CardBanners.module.css';
import { navigate } from '@/app/router';
import { actions } from '@/store';
import type { Card } from '@/types';
import { Button, ConfirmDialog, toast } from '@/ui';

/** Bandeaux d'état : carte archivée (restaurer / supprimer définitivement), carte modèle. */
export function CardBanners({ card, canEdit, onDeleted }: { card: Card; canEdit: boolean; onDeleted: () => void }) {
  const [confirm, setConfirm] = useState(false);

  const fromTemplate = () => {
    const id = actions.createCardFromTemplate(card.id, { listId: card.listId, afterCardId: card.id });
    if (id) {
      toast.success('Carte créée à partir du modèle');
      navigate({ name: 'card', cardId: id });
    }
  };

  return (
    <>
      {card.archived ? (
        <div className={styles.archived} role="status">
          <Archive aria-hidden />
          <span className={styles.text}>Cette carte est archivée.</span>
          {canEdit ? (
            <span className={styles.actions}>
              <Button size="sm" variant="secondary" onClick={() => actions.restoreCard(card.id)}>
                Restaurer
              </Button>
              <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
                Supprimer
              </Button>
            </span>
          ) : null}
        </div>
      ) : null}
      {card.isTemplate ? (
        <div className={styles.template} role="status">
          <LayoutTemplate aria-hidden />
          <span className={styles.text}>Cette carte est un modèle.</span>
          {canEdit && !card.archived ? (
            <span className={styles.actions}>
              <Button size="sm" variant="secondary" onClick={fromTemplate}>
                Créer une carte
              </Button>
            </span>
          ) : null}
        </div>
      ) : null}
      <ConfirmDialog
        open={confirm}
        title="Supprimer définitivement la carte ?"
        message="La carte, ses checklists, ses pièces jointes et ses commentaires seront supprimés. Ses liens avec d’autres cartes seront retirés."
        confirmLabel="Supprimer la carte"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          actions.deleteCard(card.id);
          onDeleted();
        }}
      />
    </>
  );
}
