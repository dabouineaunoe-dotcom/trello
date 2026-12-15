import { lazy, Suspense } from 'react';
import { AppShell } from './AppShell/AppShell';
import { ErrorBoundary } from './ErrorBoundary';
import { useRoute } from './router';
import { useThemeSync } from './theme';
import { Spinner, Toaster } from '@/ui';

// Page de démonstration des primitives : développement uniquement (absente du build).
const UiKit = import.meta.env.DEV ? lazy(() => import('./UiKit/UiKitPage')) : null;

/** Racine de l'application : thème, route, charpente, toasts. */
export function App() {
  useThemeSync();
  const route = useRoute();
  return (
    <ErrorBoundary scope="page">
      {route.name === 'ui-kit' && UiKit ? (
        <Suspense fallback={<Spinner />}>
          <UiKit />
        </Suspense>
      ) : (
        <AppShell route={route} />
      )}
      <Toaster />
    </ErrorBoundary>
  );
}
