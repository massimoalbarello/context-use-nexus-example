import { t } from 'elysia';
import { MAX_PHOTO_BYTES } from '#backend/models/photos/model.ts';

const id = t.String({ pattern: '^[a-f0-9]{64}$' });
const date = t.String({ format: 'date' });
export const photoParams = t.Object({ id });
export const photoSchema = t.Object({ id, date });
export const uploadSchema = {
  query: t.Object({ date }),
  body: t.Object({ photo: t.File({ maxSize: MAX_PHOTO_BYTES }) }),
  response: t.Object({ id, date, created: t.Boolean() }),
};
