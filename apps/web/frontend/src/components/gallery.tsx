import { Button } from '@repo/ui/button';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { url } from '../lib/rings';
import { type Photo, removePhoto } from '../queries/photos';
import { Icon } from './icons';

const minSwipe = 60;
export function year(photo: Photo) {
  return photo.date.split('-')[0]!;
}
function formatted(photo: Photo) {
  return new Date(`${photo.date}T12:00`).toLocaleDateString('it-IT', { dateStyle: 'long' });
}

export function Gallery({ photos, open }: { photos: Photo[]; open: (photo: Photo) => void }) {
  if (!photos.length) {
    return (
      <div className="empty">
        <Icon name="grid" />
        <h2>Il tuo rullino è vuoto</h2>
        <p>Qui troverai le foto che aggiungi al Vault.</p>
      </div>
    );
  }
  const groups = Object.groupBy(photos, year);
  return (
    <div id="gallery">
      {Object.keys(groups)
        .sort()
        .reverse()
        .map((value) => {
          const group = groups[value]!;
          return (
            <section key={value}>
              <h2>
                {value}
                <small>{group.length} foto</small>
              </h2>
              <div className="tiles">
                {group.map((photo) => (
                  <button
                    type="button"
                    aria-label={formatted(photo)}
                    key={photo.id}
                    onClick={() => open(photo)}
                  >
                    <img loading="lazy" src={url(photo, true)} alt="" />
                    <time dateTime={photo.date}>
                      {formatted(photo).split(' ').slice(0, -1).join(' ')}
                    </time>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
    </div>
  );
}

interface ViewerProps {
  slides: Photo[];
  initial: number;
  close: () => void;
  deleted: () => Promise<void>;
}
export function Viewer({ slides, initial, close, deleted }: ViewerProps) {
  const [index, setIndex] = useState(initial);
  const viewer = useRef<HTMLDialogElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const touch = useRef(0);
  const photo = slides[index]!;
  const move = (step: number) => setIndex((prev) => (prev + step + slides.length) % slides.length);
  const remove = useMutation({ mutationFn: removePhoto, onSuccess: deleted });
  useEffect(() => {
    const dialog = viewer.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <>
      <dialog
        ref={viewer}
        id="viewer"
        aria-labelledby="caption"
        onCancel={close}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            move(-1);
          }
          if (e.key === 'ArrowRight') {
            move(1);
          }
        }}
        onTouchStart={(e) => {
          touch.current = e.touches[0]!.clientX;
        }}
        onTouchEnd={(e) => {
          const distance = touch.current - e.changedTouches[0]!.clientX;
          if (Math.abs(distance) > minSwipe && window.visualViewport?.scale === 1) {
            move(Math.sign(distance));
          }
        }}
      >
        <div className="view-bar">
          <p id="caption">
            {photo.example ? 'Esempio · ' : ''}
            {formatted(photo)}
          </p>
          <Button className="round dismiss" aria-label="Chiudi" onClick={close}>
            <Icon name="close" />
          </Button>
        </div>
        <div className="stage">
          {slides.length > 1 && (
            <Button
              className="round previous"
              aria-label="Foto precedente"
              onClick={() => move(-1)}
            >
              <Icon name="arrow" />
            </Button>
          )}
          <img id="full" src={url(photo)} alt={`Foto del ${formatted(photo)}`} />
          {slides.length > 1 && (
            <Button className="round next" aria-label="Foto successiva" onClick={() => move(1)}>
              <Icon name="arrow" />
            </Button>
          )}
        </div>
        <div className="view-bar">
          <span id="position">
            {index + 1} / {slides.length}
          </span>
          {!photo.example && (
            <Button id="delete" variant="ghost" onClick={() => confirm.current?.showModal()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
              </svg>
              Elimina
            </Button>
          )}
        </div>
      </dialog>
      <dialog ref={confirm} id="confirm" aria-labelledby="question">
        <h2 id="question">Eliminare la foto?</h2>
        <p>La copia nel Vault verrà eliminata. L’originale sul dispositivo resterà al suo posto.</p>
        <div className="confirm-buttons">
          <Button
            variant="ghost"
            disabled={remove.isPending}
            onClick={() => confirm.current?.close()}
          >
            Annulla
          </Button>
          <Button id="remove" disabled={remove.isPending} onClick={() => remove.mutate(photo.id)}>
            Elimina
          </Button>
        </div>
        {remove.error && (
          <p id="delete-error" role="alert">
            {remove.error.message}
          </p>
        )}
      </dialog>
    </>
  );
}
