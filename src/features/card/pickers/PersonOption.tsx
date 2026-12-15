import { Check } from 'lucide-react';
import p from './pickers.module.css';
import type { Member } from '@/types';
import { Avatar, cx } from '@/ui';

interface PersonOptionProps {
  person: Member;
  selected: boolean;
  disabled?: boolean;
  hint?: string;
  onToggle: () => void;
}

/** Ligne « personne » d'un sélecteur : avatar, nom, coche. */
export function PersonOption({ person, selected, disabled, hint, onToggle }: PersonOptionProps) {
  const name = person.name || 'Quelqu’un';
  return (
    <li>
      <button
        type="button"
        className={cx(p.option, selected && p.optionSelected)}
        aria-pressed={selected}
        disabled={disabled}
        onClick={onToggle}
      >
        <Avatar name={person.name} color={person.color} {...(person.avatarUrl ? { src: person.avatarUrl } : {})} size="md" tooltip={false} />
        <span className={p.optionText}>
          <span className={p.optionTitle}>
            {name}
            {person.isMe ? ' (vous)' : ''}
          </span>
          {hint ? <span className={p.optionHint}>{hint}</span> : null}
        </span>
        {selected ? <Check className={p.check} aria-hidden /> : null}
      </button>
    </li>
  );
}
