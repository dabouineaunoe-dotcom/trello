import { useState, type FormEvent } from 'react';
import { navigate } from '@/app/router';
import { actions } from '@/store';
import { Button, Input, Modal } from '@/ui';

export interface CreateBoardDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * RENDU PROVISOIRE (équipe Tableau) — création de tableau, montée par l'AppShell et ouverte par
 * `appUi.openCreateBoard()`. À enrichir : fond, visibilité, aperçu en direct, modèles, import.
 */
export function CreateBoardDialog({ open, onClose }: CreateBoardDialogProps) {
  return open ? <CreateBoardForm onClose={onClose} /> : null;
}

function CreateBoardForm({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const formId = 'create-board-form';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Donnez un titre à votre tableau.');
      return;
    }
    const id = actions.createBoard({ title });
    if (id) {
      onClose();
      navigate({ name: 'board', boardId: id });
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Créer un tableau"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            Créer le tableau
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        <Input
          data-autofocus
          label="Titre du tableau"
          required
          size="lg"
          maxLength={120}
          placeholder="Ex. Lancement du site"
          value={title}
          error={error}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
        />
      </form>
    </Modal>
  );
}
