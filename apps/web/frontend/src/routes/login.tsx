import { Button } from '@repo/ui/button';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { Icon } from '../components/icons';
import { Header, Intro } from '../components/layout';
import { Rings } from '../components/rings';
import { examples } from '../lib/examples';
import { registerAccount, sessionOptions, signIn } from '../queries/session';
export const Route = createFileRoute('/login')({
  beforeLoad: async ({ context }) => {
    if (await context.queryClient.fetchQuery(sessionOptions)) {
      throw redirect({ to: '/' });
    }
  },
  component: Login,
});
function Login() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const completed = async () => {
    client.clear();
    await navigate({ to: '/' });
  };
  const register = useMutation({ mutationFn: registerAccount, onSuccess: completed });
  const login = useMutation({ mutationFn: signIn, onSuccess: completed });
  const pending = register.isPending || login.isPending;
  return (
    <div className="login">
      <Header />
      <main>
        <section className="home">
          <Intro empty />
          <Rings photos={examples} library={examples} />
          <div className="actions">
            <p id="description">
              Ogni anno è un anello, ogni foto una luce.
              <br />
              <span>Accedi con una passkey per ritrovare le tue foto.</span>
            </p>
            <div className="login-buttons">
              <Button className="primary" disabled={pending} onClick={() => register.mutate()}>
                <Icon name="lock" />
                {register.isPending ? 'Creazione…' : 'Crea account con passkey'}
              </Button>
              <Button
                variant="ghost"
                className="login-link"
                disabled={pending}
                onClick={() => login.mutate()}
              >
                {login.isPending ? 'Accesso…' : 'Accedi'}
              </Button>
            </div>
            {(register.error || login.error) && (
              <p className="login-error" role="alert">
                Operazione non completata. Riprova con la tua passkey.
              </p>
            )}
            <p className="privacy">Usa il volto, l’impronta o il PIN del dispositivo.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
