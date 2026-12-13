import { runMigrations } from 'context-assets/db/migrate.ts';
import { createApp } from '#backend/app.ts';
import { createSqliteDatabase } from '#backend/db/client.ts';
import { loadAuthSecret } from '#backend/lib/auth/auth-secret.ts';
import { createAuth } from '#backend/lib/auth/better-auth.ts';
import { loadEnv } from '#backend/lib/env.ts';
import { MAX_PHOTO_BYTES } from '#backend/models/photos/model.ts';
import { FrontendAssetsRepository } from '#backend/repositories/frontend-assets/repository.ts';
import { PhotosRepository } from '#backend/repositories/photos/repository.ts';
import { FrontendAssetsService } from '#backend/services/frontend-assets/service.ts';
import { PhotosService } from '#backend/services/photos/service.ts';

const multipartOverhead = 65_536;
const env = loadEnv();
const secret = await loadAuthSecret({
  dataFolder: env.DATA_FOLDER,
  environmentSecret: env.BETTER_AUTH_SECRET,
});
const database = await createSqliteDatabase({ dataFolder: env.DATA_FOLDER });
try {
  await runMigrations({ db: database });
  const app = createApp({
    auth: createAuth({
      database,
      baseUrl: env.BASE_URL,
      nibrunHostname: env.NIBRUN_HOSTNAME,
      secret: secret.value,
    }),
    photos: new PhotosService(new PhotosRepository({ database, dataFolder: env.DATA_FOLDER })),
    frontend: new FrontendAssetsService(new FrontendAssetsRepository()),
    origin: env.BASE_URL.origin,
  }).listen({
    port: env.PORT,
    hostname: '0.0.0.0',
    maxRequestBodySize: MAX_PHOTO_BYTES + multipartOverhead,
  });
  console.log(`Application listening on http://0.0.0.0:${app.server!.port}`);
  let stopping = false;
  const stop = async () => {
    if (stopping) {
      return;
    }
    stopping = true;
    await app.stop();
    await database.close();
  };
  process.once('SIGTERM', () => {
    void stop();
  });
  process.once('SIGINT', () => {
    void stop();
  });
} catch (error) {
  await database.close();
  throw error;
}
