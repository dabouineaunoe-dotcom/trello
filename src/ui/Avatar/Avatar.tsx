import { useState } from 'react';
import styles from './Avatar.module.css';
import { Tooltip } from '../Tooltip/Tooltip';
import { cx } from '../utils/cx';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  /** Nom complet ; `''` = personne non résolue (« Quelqu’un », initiale « ? »). */
  name: string;
  /** Couleur de fond des initiales (`Member.color`). */
  color?: string;
  /** Photo (`Member.avatarUrl`). En cas d'échec de chargement : initiales. */
  src?: string;
  /** `xs` 20 · `sm` 24 (recto de carte) · `md` 28 (défaut) · `lg` 36 · `xl` 48 px. */
  size?: AvatarSize;
  /** Affiche le nom en infobulle (défaut `true`). */
  tooltip?: boolean;
  /** Anneau de la couleur de la surface (piles d'avatars). */
  ring?: boolean;
  className?: string;
}

const UNKNOWN = 'Quelqu’un';

/** Initiales : première lettre des deux premiers mots. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = Array.from(words[0] ?? '')[0] ?? '';
  const second = words.length > 1 ? (Array.from(words[words.length - 1] ?? '')[0] ?? '') : '';
  return (first + second).toLocaleUpperCase('fr');
}

/** Avatar d'une personne : photo ou initiales sur sa couleur. */
export function Avatar({ name, color = 'var(--accent)', src, size = 'md', tooltip = true, ring, className }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const display = name || UNKNOWN;
  const showImage = src && !failed;
  const node = (
    <span
      role="img"
      aria-label={display}
      className={cx(styles.avatar, styles[size], ring && styles.ring, className)}
      style={showImage ? undefined : { backgroundColor: color }}
    >
      {showImage ? <img className={styles.image} src={src} alt="" draggable={false} onError={() => setFailed(true)} /> : <span aria-hidden>{initials(name)}</span>}
    </span>
  );
  return tooltip ? (
    <Tooltip content={display} describe={false}>
      {node}
    </Tooltip>
  ) : (
    node
  );
}

export interface AvatarPerson {
  id: string;
  name: string;
  color?: string;
  avatarUrl?: string;
}

export interface AvatarStackProps {
  /** Personnes à afficher, dans l'ordre (un `Member` convient tel quel). */
  people: readonly AvatarPerson[];
  /** Nombre d'avatars visibles avant « +N » (défaut 4). */
  max?: number;
  size?: AvatarSize;
  /** `true` sur un fond de tableau : anneau translucide au lieu de la couleur de surface. */
  onGlass?: boolean;
  className?: string;
}

/** Pile d'avatars qui se chevauchent, avec compteur « +N » au-delà de `max`. */
export function AvatarStack({ people, max = 4, size = 'sm', onGlass, className }: AvatarStackProps) {
  if (people.length === 0) return null;
  const visible = people.length > max ? people.slice(0, max - 1) : people;
  const hidden = people.slice(visible.length);
  return (
    <span className={cx(styles.stack, onGlass && styles.onGlass, className)} role="group" aria-label={`${people.length} membre${people.length > 1 ? 's' : ''}`}>
      {visible.map((p) => (
        <Avatar key={p.id} name={p.name} color={p.color} src={p.avatarUrl} size={size} ring />
      ))}
      {hidden.length > 0 ? (
        <Tooltip content={hidden.map((p) => p.name || UNKNOWN).join(', ')} describe={false}>
          <span className={cx(styles.avatar, styles[size], styles.ring, styles.more)} role="img" aria-label={`et ${hidden.length} de plus`}>
            +{hidden.length}
          </span>
        </Tooltip>
      ) : null}
    </span>
  );
}
