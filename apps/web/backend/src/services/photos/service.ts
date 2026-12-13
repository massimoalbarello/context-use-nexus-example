import { isEmbeddableAssetMedia } from '@context-use/context-use/client';
import { AppError, BadRequestError, NotFoundError } from '#backend/lib/errors.ts';
import { type Actor, MEBIBYTE, PHOTO_LIMIT } from '#backend/models/photos/model.ts';
import type { PhotosRepositoryContract } from '#backend/repositories/photos/repository.ts';

const reservedMiB = 512;
const reservedSpace = reservedMiB * MEBIBYTE;
const maxPixels = 8_000_000;
const thumbnailSize = 440;
const maxPending = 4;
const media = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

function hash(input: string | Uint8Array) {
  return new Bun.CryptoHasher('sha256').update(input).digest('hex');
}

async function decode(bytes: Uint8Array) {
  try {
    const image = new Bun.Image(bytes, { maxPixels });
    const { format } = await image.metadata();
    if (!Object.hasOwn(media, format)) {
      throw new Error('Unsupported format');
    }
    const mediaType = media[format as keyof typeof media];
    if (!isEmbeddableAssetMedia(mediaType)) {
      throw new Error('Unsupported asset');
    }
    const preview = await image
      .resize(thumbnailSize, thumbnailSize, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 83 })
      .blob();
    return { preview, mediaType, extension: format === 'jpeg' ? 'jpg' : format };
  } catch {
    throw new BadRequestError('Immagine non valida o troppo grande.');
  }
}

export class PhotosService {
  private readonly photos: PhotosRepositoryContract;
  private tail = Promise.resolve();
  private pending = 0;
  constructor(photos: PhotosRepositoryContract) {
    this.photos = photos;
  }

  // Serialize image decoding and writes to bound memory and protect the per-account quota.
  private write<T>(job: () => Promise<T>) {
    if (this.pending >= maxPending) {
      throw new AppError({ statusCode: 429, message: 'Riprova tra poco.' });
    }
    this.pending++;
    const result = this.tail.then(job);
    const done = () => {
      this.pending--;
    };
    this.tail = result.then(done, done);
    return result;
  }

  list({ actor }: { actor: Actor }) {
    return this.photos.list({ ownerId: actor.userId });
  }

  add({ actor, date, file }: { actor: Actor; date: string; file: Blob }) {
    return this.write(async () => {
      const ownerId = actor.userId;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const contentHash = hash(bytes);
      const id = hash(ownerId + contentHash);
      const existing = await this.photos.find({ ownerId, readableId: id });
      if (existing) {
        return { ...existing, created: false };
      }
      if (
        (await this.photos.count({ ownerId })) >= PHOTO_LIMIT ||
        (await this.photos.freeBytes()) < reservedSpace
      ) {
        throw new AppError({
          statusCode: 507,
          message: 'Spazio esaurito. Elimina qualche foto e riprova.',
        });
      }
      const photo = { id, date };
      await this.photos.save({ ownerId, photo, bytes, contentHash, ...(await decode(bytes)) });
      return { ...photo, created: true };
    });
  }

  async read({ actor, id, thumbnail }: { actor: Actor; id: string; thumbnail: boolean }) {
    const file = await this.photos.read({ ownerId: actor.userId, readableId: id, thumbnail });
    if (!file) {
      throw new NotFoundError();
    }
    return file;
  }

  remove({ actor, id }: { actor: Actor; id: string }) {
    return this.write(async () => {
      if (!(await this.photos.remove({ ownerId: actor.userId, readableId: id }))) {
        throw new NotFoundError();
      }
    });
  }
}

export type PhotosServiceContract = Pick<PhotosService, 'list' | 'add' | 'read' | 'remove'>;
