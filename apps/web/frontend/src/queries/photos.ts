import { queryOptions } from '@tanstack/react-query';
import { api } from '../lib/api';
import { prepare } from '../lib/prepare';

const insufficientStorage = 507;
const photos = api.api.photos;
export const photoKeys = { owner: (userId: string) => ['photos', userId] as const };
export function photosOptions(userId: string) {
  return queryOptions({
    queryKey: photoKeys.owner(userId),
    queryFn: async () => {
      const { data, error } = await photos.get();
      if (error) {
        throw new Error('Impossibile aprire il Vault.');
      }
      return data.sort(newestFirst);
    },
  });
}
export type Photo = NonNullable<Awaited<ReturnType<typeof photos.get>>['data']>[number] & {
  example?: string;
};

// biome-ignore lint/complexity/useMaxParams: Array.sort passes two entries to its comparator.
function newestFirst(a: Photo, b: Photo) {
  return b.date.localeCompare(a.date);
}
export async function uploadPhoto(file: File) {
  const { date, blob } = await prepare(file);
  const result = await photos.post(
    { photo: new File([blob], 'foto.jpg', { type: blob.type }) },
    { query: { date } },
  );
  if (result.error) {
    throw new Error(
      result.status === insufficientStorage ? 'Spazio esaurito.' : 'Caricamento non riuscito.',
    );
  }
  return result.data;
}

export async function removePhoto(id: string) {
  const result = await photos({ id }).delete();
  if (result.error) {
    throw new Error('Impossibile eliminare la foto. Riprova.');
  }
}
