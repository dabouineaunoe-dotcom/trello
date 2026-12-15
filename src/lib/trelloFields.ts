/** Correspondances Trello → Flowboard : couleurs et champs personnalisés (voir `trelloImport`). */
import { isLabelColor } from './colors';
import { parseDate } from './dates';
import { newId } from './ids';
import type { CustomFieldDef, CustomFieldType, CustomFieldValue, ISO, LabelColor, LabelShade } from '@/types';

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const objects = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObject) : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const iso = (v: unknown): ISO | undefined => {
  const d = typeof v === 'string' ? parseDate(v) : null;
  return d ? d.toISOString() : undefined;
};
const byPos = (a: Raw, b: Raw): number => num(a.pos, 0) - num(b.pos, 0);

/** `green_dark` → { color: 'green', shade: 'dark' } ; couleur absente ou inconnue → ardoise claire. */
export function mapTrelloColor(value: unknown): { color: LabelColor; shade: LabelShade } {
  const [base, variant] = str(value).split('_');
  if (!isLabelColor(base)) return { color: 'black', shade: 'light' };
  return { color: base, shade: variant === 'dark' ? 'dark' : variant === 'light' ? 'light' : 'base' };
}

const FIELD_TYPES: Record<string, CustomFieldType> = { text: 'text', number: 'number', date: 'date', checkbox: 'checkbox', list: 'list' };

export interface FieldMapping {
  def: CustomFieldDef;
  options: Map<string, string>;
}

export function importCustomFields(raw: Raw): Map<string, FieldMapping> {
  const fields = new Map<string, FieldMapping>();
  for (const f of objects(raw.customFields)) {
    const type = FIELD_TYPES[str(f.type)];
    if (!type || !str(f.id)) continue;
    const options = new Map<string, string>();
    const def: CustomFieldDef = {
      id: newId(),
      name: str(f.name) || 'Champ',
      type,
      showOnFront: isObject(f.display) ? f.display.cardFront === true : false,
    };
    if (type === 'list') {
      def.options = objects(f.options)
        .sort(byPos)
        .map((o) => {
          const id = newId();
          options.set(str(o.id), id);
          const { color } = mapTrelloColor(o.color);
          const label = isObject(o.value) ? str(o.value.text) : '';
          return isLabelColor(str(o.color)) ? { id, label, color } : { id, label };
        });
    }
    fields.set(str(f.id), { def, options });
  }
  return fields;
}

export function importFieldValue(item: Raw, mapping: FieldMapping): CustomFieldValue {
  const value = isObject(item.value) ? item.value : {};
  switch (mapping.def.type) {
    case 'text':
      return str(value.text) || null;
    case 'number': {
      const n = Number(value.number);
      return str(value.number) !== '' && Number.isFinite(n) ? n : null;
    }
    case 'date':
      return iso(value.date) ?? null;
    case 'checkbox':
      return value.checked === 'true' || value.checked === true;
    case 'list':
      return mapping.options.get(str(item.idValue)) ?? null;
  }
}

