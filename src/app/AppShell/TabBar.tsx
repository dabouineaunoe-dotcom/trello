import { CalendarDays, LayoutGrid, Search, UserRound } from 'lucide-react';
import { AccountMenu } from './menus';
import styles from './TabBar.module.css';
import { appUi } from '../uiStore';
import { cx, usePopover } from '@/ui';

export interface TabBarProps {
  /** Onglet mis en évidence. */
  active: 'boards' | 'search' | 'planner';
}

/** Barre d'onglets basse (< 640 px) : Tableaux · Recherche · Planner · Compte. */
export function TabBar({ active }: TabBarProps) {
  const account = usePopover('menu');
  return (
    <nav className={styles.tabbar} aria-label="Sections">
      <a href="#home" className={cx(styles.tab, active === 'boards' && styles.active)} aria-current={active === 'boards' ? 'page' : undefined}>
        <LayoutGrid aria-hidden />
        <span>Tableaux</span>
      </a>
      <button type="button" className={cx(styles.tab, active === 'search' && styles.active)} onClick={appUi.openSearch}>
        <Search aria-hidden />
        <span>Recherche</span>
      </button>
      <a href="#planner" className={cx(styles.tab, active === 'planner' && styles.active)} aria-current={active === 'planner' ? 'page' : undefined}>
        <CalendarDays aria-hidden />
        <span>Planner</span>
      </a>
      <button {...account.triggerProps} type="button" className={cx(styles.tab, account.open && styles.active)}>
        <UserRound aria-hidden />
        <span>Compte</span>
      </button>
      <AccountMenu open={account.open} onClose={account.close} anchorRef={account.anchorRef} />
    </nav>
  );
}
