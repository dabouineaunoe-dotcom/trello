import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { FieldForm } from './FieldForm';
import { FIELD_TYPE_LABEL } from './fieldTypes';
import s from './sections.module.css';
import { usePerms } from '../usePerms';
import { actions } from '@/store';
import type { Board, CustomFieldDef } from '@/types';
import { Button, IconButton } from '@/ui';

/** Champs personnalisés du tableau : créer, renommer, options, recto, supprimer (annulable). */
export function FieldsSection({ board }: { board: Board }) {
  const { editBoard } = usePerms(board.id);
  const [editing, setEditing] = useState<CustomFieldDef | 'new' | null>(null);

  return (
    <div className={s.section}>
      <p className={s.text}>Ajoutez des informations propres à ce tableau (priorité, estimation, client…). Leur valeur se saisit dans chaque carte.</p>
      {editing ? <FieldForm key={editing === 'new' ? 'new' : editing.id} board={board} field={editing === 'new' ? null : editing} onDone={() => setEditing(null)} /> : null}
      {board.customFields.length === 0 ? (
        <p className={s.empty}>Aucun champ personnalisé.</p>
      ) : (
        <ul className={s.list} aria-label="Champs personnalisés">
          {board.customFields.map((field) => (
            <li key={field.id} className={s.item}>
              <span className={s.itemTitle}>
                {field.name}
                <span className={s.itemMeta}>
                  {' · '}
                  {FIELD_TYPE_LABEL[field.type]}
                </span>
              </span>
              {field.showOnFront ? <Eye aria-label="Affiché au recto" width={16} height={16} /> : <EyeOff aria-label="Masqué au recto" width={16} height={16} />}
              {editBoard ? (
                <>
                  <IconButton size="sm" icon={<Pencil />} label={`Modifier le champ ${field.name}`} onClick={() => setEditing(field)} />
                  <IconButton size="sm" icon={<Trash2 />} label={`Supprimer le champ ${field.name}`} onClick={() => actions.deleteCustomField(board.id, field.id)} />
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {editBoard && editing === null ? (
        <Button variant="subtle" iconLeft={<Plus />} fullWidth onClick={() => setEditing('new')}>
          Nouveau champ
        </Button>
      ) : null}
    </div>
  );
}
