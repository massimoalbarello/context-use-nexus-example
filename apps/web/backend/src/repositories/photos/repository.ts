import { statfs } from 'node:fs/promises';
import { type TypedSQL, withTypes } from '@ilbertt/bun-sqlgen';
import type { SQL } from 'bun';
import { createLocalStorage } from 'context-assets/lib/storage/client.ts';
import { AssetsRepository } from 'context-assets/repositories/assets/repository.ts';
import { PHOTO_LIMIT, type Photo, type Upload } from '#backend/models/photos/model.ts';
import type { Queries } from '#backend/queries.gen.ts';

type Key = { ownerId: string; readableId: string };
export interface PhotosRepositoryContract {
  list(input: { ownerId: string }): Promise<Photo[]>;
  count(input: { ownerId: string }): Promise<number>;
  freeBytes(): Promise<number>;
  find(input: Key): Promise<Photo | null>;
  read(input: Key & { thumbnail: boolean }): Promise<{ blob: Blob; mediaType: string } | null>;
  save(upload: Upload): Promise<void>;
  remove(input: Key): Promise<boolean>;
}

export class PhotosRepository implements PhotosRepositoryContract {
  private readonly sql: TypedSQL<Queries>;
  private readonly assets: AssetsRepository;
  private readonly storage: ReturnType<typeof createLocalStorage>;
  private readonly dataFolder: string;

  constructor({ database, dataFolder }: { database: SQL; dataFolder: string }) {
    this.sql = withTypes<Queries>(database);
    this.assets = new AssetsRepository(database);
    this.storage = createLocalStorage({ dataFolder });
    this.dataFolder = dataFolder;
  }
  async count({ ownerId }: { ownerId: string }) {
    const [row] = await this.sql.CountPhotos`
     /* @notNull total */
     select count(*) as total from asset where owner_id=${ownerId} and archived_at is null
   `;
    return Number(row!.total);
  }
  async freeBytes() {
    const disk = await statfs(this.dataFolder);
    return disk.bavail * disk.bsize;
  }
  async list({ ownerId }: { ownerId: string }) {
    const { items } = await this.assets.list({ ownerId, limit: PHOTO_LIMIT, offset: 0 });
    return items.map(({ readableId: id, name: date }) => ({ id, date }));
  }
  async find(key: Key) {
    const asset = await this.assets.find(key);
    return asset ? { id: asset.readableId, date: asset.name } : null;
  }
  async read({ thumbnail, ...key }: Key & { thumbnail: boolean }) {
    const asset = await this.assets.find(key);
    if (!asset) {
      return null;
    }
    return {
      blob: this.storage.file(asset.storageKey + (thumbnail ? '.webp' : '')),
      mediaType: thumbnail ? 'image/webp' : asset.mediaType,
    };
  }
  async save({ ownerId, photo, contentHash, preview, mediaType, bytes, extension }: Upload) {
    const id = Bun.randomUUIDv7();
    const storageKey = `${ownerId}/assets/${id}/content.${extension}`;
    const now = new Date().toISOString();
    try {
      await this.storage.write(storageKey, new Blob([bytes], { type: mediaType }));
      await this.storage.write(`${storageKey}.webp`, preview);
      const result = await this.assets.create({
        id,
        ownerId,
        readableId: photo.id,
        name: photo.date,
        mediaType,
        extension,
        storageKey,
        sizeBytes: bytes.length,
        contentHash,
        createdAt: now,
        updatedAt: now,
        change: { clientName: 'Nexus', message: 'Foto aggiunta al Vault' },
      });
      if (result.state !== 'created') {
        throw new Error('Asset name conflict');
      }
    } catch (error) {
      await Promise.allSettled([
        this.storage.delete(storageKey),
        this.storage.delete(`${storageKey}.webp`),
      ]);
      throw error;
    }
  }
  async remove({ ownerId, readableId }: Key) {
    const asset = await this.assets.find({ ownerId, readableId });
    if (!asset) {
      return false;
    }
    // Context Use normally archives assets. Removing a Nexus photo also removes the index and history.
    await this.sql.begin(async (tx) => {
      await tx.DeletePhotoIndex`delete from hypermedia_search_document where owner_id=${ownerId}
       and resource_type='asset' and readable_id=${readableId}`;
      await tx.DeletePhotoHistory`delete from resource_change where owner_id=${ownerId}
       and resource_type='asset' and readable_id=${readableId}`;
      await tx.DeletePhoto`delete from asset where owner_id=${ownerId} and id=${asset.id}`;
    });
    await this.storage.delete(asset.storageKey);
    await this.storage.delete(`${asset.storageKey}.webp`);
    return true;
  }
}
