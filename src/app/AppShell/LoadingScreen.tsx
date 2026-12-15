import { CloudOff, TriangleAlert } from 'lucide-react';
import styles from './LoadingScreen.module.css';
import type { LoadStatus } from '@/store';
import { EmptyState, Skeleton, Spinner } from '@/ui';

export interface LoadingScreenProps {
  status: Exclude<LoadStatus, 'ready'>;
  errorMessage?: string;
}

/**
 * Zone principale tant que les données ne sont pas prêtes :
 * - `loading` (≤ 10 s) : animation de l'identité + tuiles fantômes ;
 * - `unreachable` : le stockage tarde — l'app basculera seule, sans rechargement ;
 * - `error` : erreur terminale du stockage.
 */
export function LoadingScreen({ status, errorMessage }: LoadingScreenProps) {
  if (status === 'error') {
    return (
      <div className={styles.center} role="alert">
        <EmptyState
          icon={<TriangleAlert />}
          title="Impossible de lire vos tableaux"
          description={errorMessage || 'Le stockage a renvoyé une erreur. Fermez puis rouvrez cette page pour réessayer.'}
        />
      </div>
    );
  }
  if (status === 'unreachable') {
    return (
      <div className={styles.center} role="status">
        <EmptyState
          icon={<CloudOff />}
          title="Le stockage tarde à répondre"
          description="Flowboard reste à l’écoute : vos tableaux s’afficheront d’eux-mêmes dès qu’il répondra. Inutile de recharger la page."
          actions={
            <span className={styles.waiting}>
              <Spinner size={14} label="" /> Nouvelle tentative en cours…
            </span>
          }
        />
      </div>
    );
  }
  return (
    <div className={styles.loading} role="status" aria-label="Chargement de vos tableaux">
      <div className={styles.pulse} aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <p className={styles.caption}>Chargement de vos tableaux…</p>
      <div className={styles.tiles} aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={96} radius="var(--radius-lg)" />
        ))}
      </div>
    </div>
  );
}
