import { Button } from '@repo/ui/button';
import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router';
import { Symbols } from '../components/icons';
import { Sky } from '../components/rings';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => (
    <>
      <Symbols />
      <Sky />
      <Outlet />
    </>
  ),
  pendingComponent: () => <main aria-live="polite">Caricamento…</main>,
  errorComponent: () => (
    <main>
      <h1>Impossibile aprire il Vault</h1>
      <Button onClick={() => window.location.reload()}>Riprova</Button>
    </main>
  ),
  notFoundComponent: () => (
    <main>
      <h1>Pagina non trovata</h1>
      <Link to="/">Torna a Nexus</Link>
    </main>
  ),
});
