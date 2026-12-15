import { TriangleAlert } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import styles from './ErrorBoundary.module.css';
import { Button, EmptyState } from '@/ui';

interface Props {
  children: ReactNode;
  /** Change de valeur = nouvelle tentative (on passe le hash : naviguer efface l'erreur). */
  resetKey?: string;
  /** `page` occupe tout l'écran (racine) ; `section` s'insère dans la zone de contenu. */
  scope?: 'page' | 'section';
}

interface State {
  error: Error | null;
  resetKey?: string;
}

/**
 * Rattrape les erreurs de rendu : la page reste utilisable et propose de réessayer.
 * Aucun rechargement de page (les écouteurs de données restent en place).
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey !== state.resetKey ? { error: null, resetKey: props.resetKey } : null;
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Flowboard] Erreur de rendu', error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className={this.props.scope === 'section' ? styles.section : styles.page} role="alert">
        <EmptyState
          icon={<TriangleAlert />}
          title="Cette vue a rencontré un problème"
          description="Vos données ne sont pas touchées. Réessayez, ou revenez à l’accueil."
          actions={
            <>
              <Button variant="primary" onClick={() => this.setState({ error: null })}>
                Réessayer
              </Button>
              <Button
                onClick={() => {
                  window.location.hash = '#home';
                  this.setState({ error: null });
                }}
              >
                Revenir à l’accueil
              </Button>
            </>
          }
        />
        <details className={styles.details}>
          <summary>Détail technique</summary>
          <pre>{error.message}</pre>
        </details>
      </div>
    );
  }
}
