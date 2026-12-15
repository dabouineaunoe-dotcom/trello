import type { CustomFieldType } from '@/types';

export const FIELD_TYPE_LABEL: Record<CustomFieldType, string> = {
  text: 'Texte',
  number: 'Nombre',
  date: 'Date',
  checkbox: 'Case à cocher',
  list: 'Liste déroulante',
};
