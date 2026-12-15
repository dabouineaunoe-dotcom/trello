import { Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { FIELD_TYPE_LABEL } from './fieldTypes';
import s from './sections.module.css';
import { actions } from '@/store';
import type { Board, CustomFieldDef, CustomFieldType, ID } from '@/types';
import { Button, IconButton, Input, Select, Switch } from '@/ui';


interface OptionDraft {
  id?: ID;
  key: string;
  label: string;
}

let nextKey = 0;
const draftOf = (label = '', id?: ID): OptionDraft => ({ key: `o${(nextKey += 1)}`, label, ...(id ? { id } : {}) });

/** Création / modification d'un champ personnalisé (le type est fixé à la création). */
export function FieldForm({ board, field, onDone }: { board: Board; field: CustomFieldDef | null; onDone: () => void }) {
  const [name, setName] = useState(field?.name ?? '');
  const [type, setType] = useState<CustomFieldType>(field?.type ?? 'text');
  const [front, setFront] = useState(field?.showOnFront ?? true);
  const [options, setOptions] = useState<OptionDraft[]>(field?.options?.map((o) => draftOf(o.label, o.id)) ?? [draftOf(), draftOf()]);
  const [error, setError] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Donnez un nom au champ.');
    const clean = options.filter((o) => o.label.trim()).map((o) => ({ label: o.label.trim(), ...(o.id ? { id: o.id } : {}) }));
    if (type === 'list' && clean.length === 0) return setError('Ajoutez au moins une option.');
    if (field) actions.updateCustomField(board.id, field.id, { name, showOnFront: front, ...(type === 'list' ? { options: clean } : {}) });
    else actions.createCustomField(board.id, { name, type, showOnFront: front, ...(type === 'list' ? { options: clean } : {}) });
    onDone();
  };

  return (
    <form className={s.card} onSubmit={submit} noValidate>
      <Input
        data-autofocus
        label="Nom du champ"
        value={name}
        maxLength={60}
        error={error && !name.trim() ? error : undefined}
        onChange={(e) => {
          setName(e.target.value);
          setError('');
        }}
      />
      {field ? (
        <p className={s.itemMeta}>Type : {FIELD_TYPE_LABEL[field.type]}</p>
      ) : (
        <Select
          label="Type"
          value={type}
          onChange={(e) => setType(e.target.value as CustomFieldType)}
          options={(Object.keys(FIELD_TYPE_LABEL) as CustomFieldType[]).map((t) => ({ value: t, label: FIELD_TYPE_LABEL[t] }))}
        />
      )}
      {type === 'list' ? (
        <fieldset className={s.group}>
          <legend className={s.groupTitle}>Options</legend>
          {options.map((o, i) => (
            <div key={o.key} className={s.row}>
              <Input
                wrapperClassName={s.grow}
                aria-label={`Option ${i + 1}`}
                value={o.label}
                maxLength={60}
                onChange={(e) => setOptions(options.map((x) => (x.key === o.key ? { ...x, label: e.target.value } : x)))}
              />
              <IconButton size="sm" icon={<X />} label={`Retirer l’option ${i + 1}`} onClick={() => setOptions(options.filter((x) => x.key !== o.key))} />
            </div>
          ))}
          {error && name.trim() ? <p className={s.itemMeta}>{error}</p> : null}
          <Button size="sm" variant="ghost" iconLeft={<Plus />} onClick={() => setOptions([...options, draftOf()])}>
            Ajouter une option
          </Button>
        </fieldset>
      ) : null}
      <Switch checked={front} onChange={setFront} label="Afficher au recto des cartes" />
      <div className={s.rowEnd}>
        <Button variant="ghost" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" variant="primary">
          {field ? 'Enregistrer' : 'Créer le champ'}
        </Button>
      </div>
    </form>
  );
}
