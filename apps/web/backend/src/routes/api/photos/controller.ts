import { Elysia, t } from 'elysia';
import type { Auth } from '#backend/lib/auth/better-auth.ts';
import { BadRequestError, ForbiddenError, UnauthorizedError } from '#backend/lib/errors.ts';
import type { PhotosServiceContract } from '#backend/services/photos/service.ts';
import { photoParams, photoSchema, uploadSchema } from './model.ts';

export function createPhotosController(input: {
  auth: Auth;
  photos: PhotosServiceContract;
  origin: string;
}) {
  return new Elysia({ prefix: '/photos' })
    .resolve(async ({ request, set }) => {
      set.headers['cache-control'] = 'private, no-store';
      set.headers['x-content-type-options'] = 'nosniff';
      set.headers['cross-origin-resource-policy'] = 'same-origin';
      const session = await input.auth.getSession({ headers: request.headers });
      if (!session) {
        throw new UnauthorizedError();
      }
      if (request.method !== 'GET' && request.headers.get('origin') !== input.origin) {
        throw new ForbiddenError('Invalid request origin.');
      }
      return { actor: { userId: session.user.id } };
    })
    .get('/', ({ actor }) => input.photos.list({ actor }), { response: t.Array(photoSchema) })
    .post(
      '/',
      ({ actor, query, body }) => {
        if (
          !Number.isFinite(Date.parse(query.date)) ||
          new Date(query.date).toISOString().split('T')[0] !== query.date
        ) {
          throw new BadRequestError('Data non valida.');
        }
        return input.photos.add({ actor, date: query.date, file: body.photo });
      },
      uploadSchema,
    )
    .get(
      '/:id',
      async ({ actor, params, query, set }) => {
        const file = await input.photos.read({
          actor,
          id: params.id,
          thumbnail: query.thumb !== undefined,
        });
        set.headers['content-type'] = file.mediaType;
        return file.blob;
      },
      { params: photoParams, query: t.Object({ thumb: t.Optional(t.String()) }) },
    )
    .delete(
      '/:id',
      async ({ actor, params }) => {
        await input.photos.remove({ actor, id: params.id });
        return { deleted: true };
      },
      { params: photoParams, response: t.Object({ deleted: t.Boolean() }) },
    );
}
