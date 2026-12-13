import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createContextUse } from '@context-use/context-use';

const HTTP_OK = 200;

// The public, single-owner entry point. No HTTP listener or sync provider needed.
test('handle a request with Context Use in the same Bun process', async () => {
  const dataDirectory = await mkdtemp(join(tmpdir(), 'context-use-example-'));
  const publicUrl = new URL('http://localhost:3000');
  try {
    const context = await createContextUse({
      dataDirectory,
      publicUrl,
      authPages: { login: '/login', consent: '/consent' },
    });
    try {
      const request = new Request(new URL('/api/health', publicUrl));
      const response = await context.app.fetch(request);
      expect(response.status).toBe(HTTP_OK);
      expect(await response.json()).toMatchObject({ status: 'ok' });
      expect(await context.ownerRegistration.status()).toEqual({ ownerRegistered: false });
    } finally {
      await context.close();
    }
  } finally {
    await rm(dataDirectory, { recursive: true, force: true });
  }
});
