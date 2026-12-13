import { Button } from '@repo/ui/button';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { uploadPhoto } from '../queries/photos';
import { Icon } from './icons';

const noticeDuration = 4500;
export function useUpload(refresh: () => Promise<void>) {
  const [drag, setDrag] = useState(false);
  const [notice, setNotice] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const timer = useRef<number>(0);
  const notify = (message: string) => {
    window.clearTimeout(timer.current);
    setNotice(message);
    timer.current = window.setTimeout(() => setNotice(''), noticeDuration);
  };
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      let added = 0,
        skipped = 0;
      const errors: string[] = [];
      window.clearTimeout(timer.current);
      for (const [i, file] of files.entries()) {
        setNotice(`Caricamento · ${i + 1} di ${files.length}`);
        try {
          const result = await uploadPhoto(file);
          if (result.created) {
            added++;
          } else {
            skipped++;
          }
        } catch (error) {
          errors.push(error instanceof Error ? error.message : 'Riprova.');
        }
      }
      return uploadSummary({ added, skipped, errors });
    },
    onSuccess: async (message) => {
      await refresh();
      notify(message);
    },
    onError: () => notify('Caricamento non riuscito. Riprova.'),
  });
  const { mutate, isPending } = upload;
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) {
        return;
      }
      e.preventDefault();
      if (!isPending && !document.querySelector('dialog[open]')) {
        setDrag(true);
      }
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) {
        setDrag(false);
      }
    };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      setDrag(false);
      if (!isPending && e.dataTransfer?.files.length && !document.querySelector('dialog[open]')) {
        mutate([...e.dataTransfer.files]);
      }
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [isPending, mutate]);
  return {
    notify,
    button: (
      <Button className="primary" disabled={isPending} onClick={() => picker.current?.click()}>
        <Icon name="add" />
        Aggiungi foto
      </Button>
    ),
    elements: (
      <>
        <input
          ref={picker}
          id="picker"
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) {
              mutate([...e.target.files]);
            }
            e.target.value = '';
          }}
        />
        {drag && (
          <div id="drop">
            <Icon name="add" />
            Rilascia le foto qui
          </div>
        )}
        {notice && (
          <div id="notice" role="status" aria-live="polite">
            {notice}
          </div>
        )}
      </>
    ),
  };
}

function uploadSummary({
  added,
  skipped,
  errors,
}: {
  added: number;
  skipped: number;
  errors: string[];
}) {
  return [
    added && (added === 1 ? '1 foto aggiunta' : `${added} foto aggiunte`),
    skipped && (skipped === 1 ? '1 foto già presente' : `${skipped} foto già presenti`),
    errors.length && `${errors.length} foto non caricate. ${errors[0]}`,
  ]
    .filter(Boolean)
    .join(' · ');
}
