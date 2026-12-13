import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Gallery, Viewer, year } from '../components/gallery';
import { Icon } from '../components/icons';
import { Header, Intro } from '../components/layout';
import { Rings } from '../components/rings';
import { useUpload } from '../components/upload';
import { examples } from '../lib/examples';
import { type Photo, photoKeys, photosOptions } from '../queries/photos';
import { sessionOptions, signOut } from '../queries/session';

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { view?: 'rullino' } =>
    search.view === 'rullino' ? { view: 'rullino' } : {},
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionOptions);
    if (!session) {
      throw redirect({ to: '/login' });
    }
    return { userId: session.user.id };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(photosOptions(context.userId)),
  component: Vault,
});

function Vault() {
  const { userId } = Route.useRouteContext();
  const roll = Route.useSearch().view === 'rullino';
  const client = useQueryClient();
  const navigate = useNavigate();
  const { data: photos } = useSuspenseQuery(photosOptions(userId));
  const [selected, setSelected] = useState('');
  const [viewer, setViewer] = useState<{ slides: Photo[]; initial: number }>();
  const refresh = () => client.invalidateQueries({ queryKey: photoKeys.owner(userId) });
  const upload = useUpload(async () => {
    setSelected('');
    await refresh();
  });
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: async () => {
      client.clear();
      await navigate({ to: '/login' });
    },
    onError: () => upload.notify('Impossibile uscire. Riprova.'),
  });
  const years = [...new Set(photos.map(year))];
  const filter = years.includes(selected) ? selected : '';
  const visible = photos.length
    ? photos.filter((photo) => !filter || year(photo) === filter)
    : examples;
  const open = (photo: Photo) => {
    const slides = roll ? photos : visible;
    setViewer({ slides, initial: slides.indexOf(photo) });
  };
  const summary = filter || (years.length === 1 ? years[0] : `${years.length} anni`);
  return (
    <>
      <Header logout={() => logout.mutate()}>
        <nav aria-label="Il tuo Vault">
          <Link
            to="/"
            search={{}}
            activeOptions={{ exact: true }}
            aria-current={!roll ? 'page' : undefined}
          >
            <Icon name="orbit" />
            Anelli
          </Link>
          <Link to="/" search={{ view: 'rullino' }} aria-current={roll ? 'page' : undefined}>
            <Icon name="grid" />
            Rullino
          </Link>
        </nav>
      </Header>
      <main>
        {roll ? (
          <section className="roll">
            <div className="roll-top">
              <div>
                <p className="eyebrow">Il tuo Vault</p>
                <h1>Il Rullino</h1>
              </div>
              {upload.button}
            </div>
            <Gallery photos={photos} open={open} />
          </section>
        ) : (
          <section className="home" id="home">
            <Intro empty={!photos.length} />
            <Rings photos={visible} library={photos} open={open} />
            <div className="actions">
              <p id="description">
                {photos.length ? (
                  <>
                    {visible.length} foto · {summary}
                    <br />
                    <span>Tocca una foto per riaprire il ricordo.</span>
                  </>
                ) : (
                  <>
                    Ogni anno è un anello, ogni foto una luce.
                    <br />
                    <span>Aggiungi le tue foto per iniziare.</span>
                  </>
                )}
              </p>
              {years.length > 1 && (
                <div id="filters">
                  {['', ...years].map((value) => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={filter === value}
                      onClick={() => setSelected(value)}
                    >
                      {value || 'Tutto'}
                    </button>
                  ))}
                </div>
              )}
              <div className="upload-row">
                {upload.button}
                <span className="drag-hint">o trascinale qui</span>
              </div>
              <p className="privacy">
                <Icon name="lock" />
                Foto riservate al tuo account
              </p>
            </div>
          </section>
        )}
      </main>
      {upload.elements}
      {viewer && (
        <Viewer
          {...viewer}
          close={() => setViewer(undefined)}
          deleted={async () => {
            setViewer(undefined);
            await refresh();
            upload.notify('Foto eliminata');
          }}
        />
      )}
    </>
  );
}
