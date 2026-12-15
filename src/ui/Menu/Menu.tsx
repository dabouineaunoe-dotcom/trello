import { Check } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import styles from './Menu.module.css';
import { Popover } from '../Popover/Popover';
import type { Placement } from '../Popover/position';
import { cx } from '../utils/cx';

export interface MenuAction {
  type?: 'item';
  /** Identifiant stable (clé React). */
  id: string;
  label: string;
  /** Icône à gauche (lucide 16 px). */
  icon?: ReactNode;
  /** Texte discret à droite : raccourci clavier, valeur courante. */
  hint?: string;
  /** Seconde ligne explicative. */
  description?: string;
  /** Action destructrice (rouge). */
  danger?: boolean;
  disabled?: boolean;
  /** Défini = élément à cocher (`menuitemcheckbox`) ; la coche s'affiche à droite. */
  checked?: boolean;
  /** `true` pour laisser le menu ouvert après le choix (bascules). */
  keepOpen?: boolean;
  onSelect: () => void;
}

export type MenuItem = MenuAction | { type: 'separator'; id?: string } | { type: 'heading'; id?: string; label: string };

export interface MenuProps {
  open: boolean;
  onClose: () => void;
  /** Le déclencheur ; le focus y revient à la fermeture. */
  anchorRef?: RefObject<HTMLElement>;
  /** Point d'ancrage pour un menu contextuel (clic droit, appui long). */
  anchorPoint?: { x: number; y: number } | null;
  items: MenuItem[];
  /** Titre visible (en-tête, utile en feuille basse). */
  title?: string;
  /** Nom accessible quand il n'y a pas de titre. */
  ariaLabel?: string;
  placement?: Placement;
  /** Largeur en px (défaut 240). */
  width?: number;
  /** Contenu libre au-dessus des éléments (carte d'identité, résumé). */
  header?: ReactNode;
}

/**
 * Menu d'actions. Clavier : ↑ ↓ (en boucle), Début / Fin, lettre = saut au premier libellé
 * correspondant, Entrée / Espace = choisir, Échap = fermer. Feuille basse sous 640 px.
 */
export function Menu({ open, onClose, anchorRef, anchorPoint, items, title, ariaLabel, placement = 'bottom-start', width = 240, header }: MenuProps) {
  return (
    <Popover
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      anchorPoint={anchorPoint}
      title={title}
      ariaLabel={ariaLabel ?? 'Menu'}
      placement={placement}
      width={width}
      padded={false}
      initialFocus="none"
    >
      <MenuList items={items} onClose={onClose} header={header} label={title ?? ariaLabel ?? 'Menu'} />
    </Popover>
  );
}

function MenuList({ items, onClose, header, label }: { items: MenuItem[]; onClose: () => void; header?: ReactNode; label: string }) {
  const listRef = useRef<HTMLDivElement>(null);

  const enabled = (): HTMLButtonElement[] =>
    Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('button[role^="menuitem"]:not(:disabled)') ?? []);

  useEffect(() => {
    enabled()[0]?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = enabled();
    if (buttons.length === 0) return;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let next: HTMLButtonElement | undefined;
    if (event.key === 'ArrowDown') next = buttons[(index + 1) % buttons.length];
    else if (event.key === 'ArrowUp') next = buttons[(index - 1 + buttons.length) % buttons.length];
    else if (event.key === 'Home') next = buttons[0];
    else if (event.key === 'End') next = buttons[buttons.length - 1];
    else if (event.key.length === 1 && /\S/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const letter = event.key.toLocaleLowerCase('fr');
      const ordered = [...buttons.slice(index + 1), ...buttons.slice(0, index + 1)];
      next = ordered.find((b) => b.dataset.label?.startsWith(letter));
      if (!next) return;
    }
    if (next) {
      event.preventDefault();
      next.focus();
    }
  };

  return (
    <div className={styles.menu}>
      {header ? <div className={styles.headerSlot}>{header}</div> : null}
      <div ref={listRef} role="menu" aria-label={label} className={styles.list} onKeyDown={onKeyDown}>
        {items.map((item, i) => {
          if (item.type === 'separator') return <div key={item.id ?? `sep-${i}`} role="separator" className={styles.separator} />;
          if (item.type === 'heading') {
            return (
              <div key={item.id ?? `head-${i}`} role="presentation" className={styles.heading}>
                {item.label}
              </div>
            );
          }
          const checkable = item.checked !== undefined;
          return (
            <button
              key={item.id}
              type="button"
              role={checkable ? 'menuitemcheckbox' : 'menuitem'}
              aria-checked={checkable ? item.checked : undefined}
              disabled={item.disabled}
              tabIndex={-1}
              data-label={item.label.toLocaleLowerCase('fr')}
              className={cx(styles.item, item.danger && styles.danger)}
              onClick={() => {
                if (!item.keepOpen) onClose();
                item.onSelect();
              }}
            >
              {item.icon ? <span className={styles.icon}>{item.icon}</span> : null}
              <span className={styles.text}>
                <span className={styles.label}>{item.label}</span>
                {item.description ? <span className={styles.description}>{item.description}</span> : null}
              </span>
              {item.hint ? <span className={styles.hint}>{item.hint}</span> : null}
              {checkable ? <Check className={cx(styles.check, item.checked && styles.checked)} aria-hidden /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
