import { CloudOff, Eye, HardDrive } from 'lucide-react';
import styles from './SyncBanner.module.css';
import { detectPlatform } from '@/platform';
import { useSync } from '@/store';

/**
 * Bandeau d'état du stockage : lecture seule, données non enregistrées, repli local.
 * Rien ne s'affiche quand tout va bien.
 */
export function SyncBanner() {
  const sync = useSync();
  if (sync.status !== 'ready') return null;

  let icon = <Eye aria-hidden />;
  let text: string | null = null;
  if (sync.readOnly) {
    text = 'Lecture seule : vous pouvez consulter ces tableaux, pas les modifier.';
  } else if (sync.persistence === 'memory') {
    icon = <CloudOff aria-hidden />;
    text = 'Stockage indisponible : vos modifications seront perdues à la fermeture de la page.';
  } else if (sync.persistence === 'local' && detectPlatform() === 'artifact') {
    icon = <HardDrive aria-hidden />;
    text = 'Stockage partagé indisponible : vos tableaux sont enregistrés sur cet appareil seulement.';
  }
  if (!text) return null;
  return (
    <div className={styles.banner} role="status">
      {icon}
      <span>{text}</span>
    </div>
  );
}
