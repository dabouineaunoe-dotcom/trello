import { Archive, ArrowRight, Copy, Eye, Pencil, Tag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Demo, Section } from './parts';
import styles from './UiKit.module.css';
import { Button, Checkbox, ConfirmDialog, Input, LabelChip, Menu, Modal, Popover, toast, usePopover, type MenuItem } from '@/ui';

const LABELS = [
  { id: 'a', color: 'green', name: 'Validé' },
  { id: 'b', color: 'orange', name: 'En attente' },
  { id: 'c', color: 'purple', name: 'Design' },
  { id: 'd', color: 'sky', name: 'Web' },
] as const;

export function OverlaysSection() {
  const labels = usePopover();
  const menu = usePopover('menu');
  const [picked, setPicked] = useState<string[]>(['a', 'c']);
  const [watching, setWatching] = useState(true);
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [context, setContext] = useState<{ x: number; y: number } | null>(null);

  const items: MenuItem[] = [
    { id: 'open', label: 'Ouvrir la carte', icon: <Pencil />, hint: 'Entrée', onSelect: () => toast.show('Carte ouverte') },
    { id: 'move', label: 'Déplacer…', icon: <ArrowRight />, onSelect: () => toast.show('Déplacer') },
    { id: 'copy', label: 'Copier…', icon: <Copy />, onSelect: () => toast.show('Copier') },
    { type: 'separator' },
    { id: 'watch', label: 'Suivre', icon: <Eye />, checked: watching, keepOpen: true, onSelect: () => setWatching((w) => !w) },
    { type: 'separator' },
    { id: 'archive', label: 'Archiver', icon: <Archive />, hint: 'C', onSelect: () => toast.undo('Carte archivée', () => toast.success('Carte restaurée')) },
    { id: 'delete', label: 'Supprimer', icon: <Trash2 />, danger: true, onSelect: () => setConfirm(true) },
  ];

  return (
    <Section id="overlays" title="Calques" lead="Popovers et menus deviennent des feuilles basses sous 640 px ; les modales passent en plein écran. Échap ferme le calque du dessus, le focus revient au déclencheur.">
      <div className={styles.grid}>
        <Demo label="Popover (sélecteur)">
          <Button {...labels.triggerProps} iconLeft={<Tag />}>
            Étiquettes
          </Button>
          <Popover open={labels.open} onClose={labels.close} anchorRef={labels.anchorRef} title="Étiquettes">
            <div className={styles.column}>
              <Input data-autofocus aria-label="Chercher une étiquette" placeholder="Chercher une étiquette" />
              {LABELS.map((l) => (
                <div key={l.id} className={styles.labelRow}>
                  <Checkbox
                    aria-label={l.name}
                    checked={picked.includes(l.id)}
                    onChange={(on) => setPicked(on ? [...picked, l.id] : picked.filter((id) => id !== l.id))}
                  />
                  <LabelChip color={l.color} name={l.name} size="lg" block onClick={() => setPicked(picked.includes(l.id) ? picked.filter((id) => id !== l.id) : [...picked, l.id])} />
                </div>
              ))}
              <Button variant="subtle" fullWidth>
                Créer une étiquette
              </Button>
            </div>
          </Popover>
        </Demo>
        <Demo label="Menu (clavier : ↑ ↓, lettres) et menu contextuel">
          <Button {...menu.triggerProps}>Actions de la carte</Button>
          <Menu open={menu.open} onClose={menu.close} anchorRef={menu.anchorRef} items={items} title="Actions" />
          <div
            className={styles.contextZone}
            onContextMenu={(e) => {
              e.preventDefault();
              setContext({ x: e.clientX, y: e.clientY });
            }}
          >
            Clic droit ici
          </div>
          <Menu open={context !== null} onClose={() => setContext(null)} anchorPoint={context} items={items} ariaLabel="Actions de la carte" />
        </Demo>
        <Demo label="Modal et ConfirmDialog">
          <Button onClick={() => setModal(true)}>Ouvrir une modale</Button>
          <Button variant="danger" onClick={() => setConfirm(true)}>
            Supprimer…
          </Button>
          <Modal
            open={modal}
            onClose={() => setModal(false)}
            title="Copier le tableau"
            footer={
              <>
                <Button variant="ghost" onClick={() => setModal(false)}>
                  Annuler
                </Button>
                <Button variant="primary" onClick={() => setModal(false)}>
                  Copier le tableau
                </Button>
              </>
            }
          >
            <div className={styles.column}>
              <Input data-autofocus label="Titre de la copie" defaultValue="Refonte du site vitrine (copie)" />
              <Checkbox checked onChange={() => undefined} label="Conserver les cartes" />
            </div>
          </Modal>
          <ConfirmDialog
            open={confirm}
            title="Supprimer cette carte ?"
            message="La carte, ses commentaires et ses pièces jointes seront supprimés. Vous pourrez annuler pendant quelques secondes."
            confirmLabel="Supprimer"
            onCancel={() => setConfirm(false)}
            onConfirm={() => {
              setConfirm(false);
              toast.undo('Carte supprimée', () => toast.success('Carte restaurée'));
            }}
          />
        </Demo>
        <Demo label="Toasts">
          <Button onClick={() => toast.show('Lien copié')}>Neutre</Button>
          <Button onClick={() => toast.success('Tableau créé')}>Succès</Button>
          <Button onClick={() => toast.error('Modification non enregistrée : le stockage ne répond pas.')}>Erreur</Button>
          <Button onClick={() => toast.undo('Carte archivée', () => toast.success('Carte restaurée'))}>Avec « Annuler »</Button>
        </Demo>
      </div>
    </Section>
  );
}
