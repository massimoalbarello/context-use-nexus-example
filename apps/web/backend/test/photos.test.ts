import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runMigrations } from 'context-assets/db/migrate.ts';
import { createSqliteDatabase } from '#backend/db/client.ts';
import { NotFoundError } from '#backend/lib/errors.ts';
import { PhotosRepository } from '#backend/repositories/photos/repository.ts';
import { PhotosService } from '#backend/services/photos/service.ts';

test('accounts can store identical photos independently and remove both image sizes after restart', async () => {
  const dataFolder = await mkdtemp(join(tmpdir(), 'nexus-photos-'));
  let database = await createSqliteDatabase({ dataFolder });
  try {
    await runMigrations({ db: database });
    const actor = { userId: Bun.randomUUIDv7() };
    const other = { userId: Bun.randomUUIDv7() };
    for (const { userId } of [actor, other]) {
      await database`insert into auth_user (id,name,email,emailVerified,createdAt,updatedAt)
     values (${userId},'Nexus',${`${userId}@accounts.invalid`},0,current_timestamp,current_timestamp)`;
    }
    const photos = new PhotosService(new PhotosRepository({ database, dataFolder }));
    const file = Bun.file(
      join(import.meta.dir, '../../frontend/src/examples/1470770841072-f978cf4d019e.jpg'),
    );
    const date = '2024-02-29';
    const [first, duplicate, second] = await Promise.all([
      photos.add({ actor, file, date }),
      photos.add({ actor, file, date: '2025-04-07' }),
      photos.add({ actor: other, file, date }),
    ]);
    expect(first.created).toBe(true);
    expect(duplicate).toEqual({ ...first, created: false });
    expect(second.id).not.toBe(first.id);
    const { id } = first;
    await database.close();
    database = await createSqliteDatabase({ dataFolder });
    await runMigrations({ db: database });
    const reopened = new PhotosService(new PhotosRepository({ database, dataFolder }));
    expect(await reopened.list({ actor })).toEqual([{ id, date }]);
    await expect(reopened.remove({ actor: other, id })).rejects.toBeInstanceOf(NotFoundError);
    const original = await reopened.read({ actor, id, thumbnail: false });
    const thumbnail = await reopened.read({ actor, id, thumbnail: true });
    expect(await original.blob.bytes()).toEqual(await file.bytes());
    expect((await new Bun.Image(await thumbnail.blob.bytes()).metadata()).format).toBe('webp');
    const [row] = await database`select storage_key from asset where owner_id=${actor.userId}`;
    const stored = join(dataFolder, 'objects', row.storage_key);
    expect(await Bun.file(stored).exists()).toBe(true);
    await reopened.remove({ actor, id });
    expect(await Bun.file(stored).exists()).toBe(false);
    expect(await Bun.file(`${stored}.webp`).exists()).toBe(false);
    expect(await reopened.list({ actor })).toEqual([]);
    expect(await reopened.list({ actor: other })).toEqual([{ id: second.id, date }]);
    expect(
      await database`select readable_id from resource_change where owner_id=${actor.userId}`,
    ).toHaveLength(0);
    expect(
      await database`select readable_id from hypermedia_search_document where owner_id=${actor.userId}`,
    ).toHaveLength(0);
  } finally {
    await database.close();
    await rm(dataFolder, { recursive: true, force: true });
  }
});
