import { useRef, type ReactNode } from 'react';
import styles from './ConfirmDialog.module.css';
import { Modal } from './Modal';
import { Button } from '../Button/Button';

export interface ConfirmDialogProps {
  open: boolean;
  /** Question posée, à l'infinitif ou sous forme de question : « Supprimer ce tableau ? ». */
  title: string;
  /** Conséquences, en une ou deux phrases. */
  message?: ReactNode;
  /** Libellé du bouton de confirmation : le verbe de l'action (« Supprimer »). */
  confirmLabel?: string;
  cancelLabel?: string;
  /** `danger` (défaut) pour une action destructrice, `default` sinon. */
  tone?: 'danger' | 'default';
  /** Désactive les boutons et affiche un spinner pendant l'action. */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation dans la page (remplace `confirm()`, interdit en artifact). Le focus initial est
 * sur « Annuler » pour les actions destructrices.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      hideClose
      initialFocusRef={tone === 'danger' ? cancelRef : confirmRef}
      footer={
        <>
          <Button ref={cancelRef} variant="ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button ref={confirmRef} variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {message ? <div className={styles.message}>{message}</div> : null}
    </Modal>
  );
}
