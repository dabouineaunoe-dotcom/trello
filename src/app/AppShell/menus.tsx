import { CirclePause, Keyboard, Monitor, Moon, Snail, Sparkles, Sun } from 'lucide-react';
import type { RefObject } from 'react';
import styles from './menus.module.css';
import { appUi } from '../uiStore';
import { MOTION_OPTIONS } from '@/features/backgrounds';
import { actions, useMe, usePrefs, useSync } from '@/store';
import type { BackgroundMotion, ThemePref } from '@/types';
import { Avatar, IconButton, Menu, usePopover, type MenuItem } from '@/ui';

const THEMES: { id: ThemePref; label: string; icon: JSX.Element }[] = [
  { id: 'light', label: 'Clair', icon: <Sun /> },
  { id: 'dark', label: 'Sombre', icon: <Moon /> },
  { id: 'system', label: 'Selon le système', icon: <Monitor /> },
];

function themeItems(current: ThemePref): MenuItem[] {
  return THEMES.map((t) => ({
    id: `theme-${t.id}`,
    label: t.label,
    icon: t.icon,
    checked: current === t.id,
    onSelect: () => actions.setTheme(t.id),
  }));
}

const MOTION_ICONS: Record<BackgroundMotion, JSX.Element> = { on: <Sparkles />, reduced: <Snail />, off: <CirclePause /> };

/** Préférence « Animations des fonds » (SPEC §12) : activées, réduites, désactivées. */
function motionItems(current: BackgroundMotion): MenuItem[] {
  return MOTION_OPTIONS.map((m) => ({
    id: `motion-${m.id}`,
    label: m.label,
    icon: MOTION_ICONS[m.id],
    checked: current === m.id,
    keepOpen: true,
    onSelect: () => actions.setBackgroundMotion(m.id),
  }));
}

/** Bouton de thème de la barre haute : clair, sombre ou selon le système. */
export function ThemeButton({ glass }: { glass: boolean }) {
  const theme = usePrefs().theme;
  const pop = usePopover('menu');
  const current = THEMES.find((t) => t.id === theme) ?? THEMES[2];
  return (
    <>
      <IconButton {...pop.triggerProps} variant={glass ? 'glass' : 'ghost'} label={`Thème : ${current?.label ?? ''}`} icon={current?.icon} />
      <Menu open={pop.open} onClose={pop.close} anchorRef={pop.anchorRef} items={themeItems(theme)} title="Thème" placement="bottom-end" width={220} />
    </>
  );
}

const PERSISTENCE_LABEL = {
  shared: 'Données partagées avec votre organisation',
  local: 'Données enregistrées sur cet appareil',
  memory: 'Données non enregistrées',
} as const;

export interface AccountMenuProps {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement>;
}

/** Menu du compte : identité, thème, animations des fonds, aide. Feuille basse sur mobile (onglet « Compte »). */
export function AccountMenu({ open, onClose, anchorRef }: AccountMenuProps) {
  const me = useMe();
  const { theme, backgroundMotion } = usePrefs();
  const persistence = useSync().persistence;
  const items: MenuItem[] = [
    { type: 'heading', label: 'Thème' },
    ...themeItems(theme),
    { type: 'separator' },
    { type: 'heading', label: 'Animations des fonds' },
    ...motionItems(backgroundMotion),
    { type: 'separator' },
    { id: 'shortcuts', label: 'Raccourcis clavier', icon: <Keyboard />, hint: '?', onSelect: appUi.openShortcuts },
  ];
  return (
    <Menu
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      items={items}
      ariaLabel="Compte"
      placement="bottom-end"
      width={280}
      header={
        <div className={styles.identity}>
          <Avatar name={me.name} color={me.color} src={me.avatarUrl} size="lg" tooltip={false} />
          <div className={styles.who}>
            <span className={styles.name}>{me.name || 'Invité'}</span>
            <span className={styles.meta}>{PERSISTENCE_LABEL[persistence]}</span>
          </div>
        </div>
      }
    />
  );
}
