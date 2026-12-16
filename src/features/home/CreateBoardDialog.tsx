import { useState, type FormEvent } from 'react';
import { BoardPreview } from './BoardPreview';
import styles from './CreateBoardDialog.module.css';
import { TemplatePicker } from './TemplatePicker';
import { navigate } from '@/app/router';
import { BackgroundPicker } from '@/features/backgrounds';
import { VISIBILITY, VISIBILITY_ORDER } from '@/features/board/header/visibility';
import { DEFAULT_BACKGROUND } from '@/lib/backgrounds';
import { getTemplate } from '@/lib/templates';
import { actions } from '@/store';
import type { BoardBackground, BoardVisibility } from '@/types';
import { Button, Input, Modal, Select } from '@/ui';

export interface CreateBoardDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Création d'un tableau (SPEC §5.1), montée par l'AppShell et ouverte par
 * `appUi.openCreateBoard()` : titre, point de départ (modèle), fond, visibilité, aperçu en direct.
 */
export function CreateBoardDialog({ open, onClose }: CreateBoardDialogProps) {
  return open ? <CreateBoardForm onClose={onClose} /> : null;
}

function CreateBoardForm({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [background, setBackground] = useState<BoardBackground>(DEFAULT_BACKGROUND);
  const [touchedBackground, setTouchedBackground] = useState(false);
  const [visibility, setVisibility] = useState<BoardVisibility>('private');
  const formId = 'create-board-form';

  const chooseTemplate = (id: string) => {
    setTemplateId(id);
    const template = getTemplate(id);
    if (template && !touchedBackground) setBackground(template.background);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Donnez un titre à votre tableau.');
      return;
    }
    const id = actions.createBoard({ title, background, visibility, ...(templateId ? { templateId } : {}) });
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
      size="md"
      align="top"
      closeOnBackdrop={false}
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
      <form id={formId} className={styles.form} onSubmit={submit} noValidate>
        <BoardPreview title={title} background={background} templateId={templateId} />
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
        <TemplatePicker value={templateId} onChange={chooseTemplate} />
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Fond</legend>
          <BackgroundPicker
            compact
            value={background}
            onChange={(bg) => {
              setBackground(bg);
              setTouchedBackground(true);
            }}
          />
        </fieldset>
        <Select
          label="Visibilité"
          hint={VISIBILITY[visibility].description}
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as BoardVisibility)}
          options={VISIBILITY_ORDER.map((v) => ({ value: v, label: VISIBILITY[v].label }))}
        />
      </form>
    </Modal>
  );
}
