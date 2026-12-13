import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { virtualPasskeyBrowser } from '@repo/browser-testing/browser';
import { startIsolatedApp } from './isolated-app';

const HTTP_NOT_FOUND = 404;
const HTTP_FORBIDDEN = 403;
const HTTP_UNAUTHORIZED = 401;
const maxLogLength = 500;
const HTTP_BAD_REQUEST = 400;
const timeout = 10000;
const app = await startIsolatedApp();
const sample = 'apps/web/frontend/src/examples/1470770841072-f978cf4d019e.jpg';
const other = 'apps/web/frontend/src/examples/1511895426328-dc8714191300.jpg';
const registration = 'Crea account con passkey';
const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };
let browser: Awaited<ReturnType<typeof virtualPasskeyBrowser>> | undefined;
try {
  browser = await virtualPasskeyBrowser({ headless: true });
  const { page } = browser;
  page.setDefaultTimeout(timeout);
  await page.setViewportSize(desktop);
  page.on('pageerror', (error) => console.error(error));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error(msg.text().slice(0, maxLogLength));
    }
  });
  await mkdir('artifacts', { recursive: true });
  await page.goto(app.origin);
  const create = page.getByRole('button', { name: registration });
  await create.waitFor();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'artifacts/login.png', fullPage: true });
  await create.click();
  await page.getByRole('button', { name: 'Aggiungi foto' }).waitFor();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'artifacts/vault.png', fullPage: true });
  const upload = page.locator('input[type=file]');
  await upload.setInputFiles([sample, other]);
  await page.getByText('2 foto aggiunte', { exact: true }).waitFor();
  await upload.setInputFiles(sample);
  await page.getByText('1 foto già presente', { exact: true }).waitFor();
  for (const [date, photo] of [
    ['2023-02-29', sample],
    ['2024-02-29', { name: 'invalid.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('invalid') }],
  ] as const) {
    const response = await page.request.post(`${app.origin}/api/photos?date=${date}`, {
      headers: { origin: app.origin },
      multipart: {
        photo:
          typeof photo === 'string'
            ? {
                name: 'sample.jpg',
                mimeType: 'image/jpeg',
                buffer: Buffer.from(await Bun.file(photo).arrayBuffer()),
              }
            : photo,
      },
    });
    assert.equal(response.status(), HTTP_BAD_REQUEST);
  }
  await page.reload();
  await page.locator('#points button').first().click();
  await page.getByRole('button', { name: 'Chiudi' }).click();
  await page.getByRole('link', { name: 'Rullino' }).click();
  await page.locator('.tiles button').last().waitFor();
  assert.equal(await page.locator('.tiles button').count(), 2);
  await page.setViewportSize(mobile);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'artifacts/rullino.png', fullPage: true });
  await page.locator('.tiles button').first().click();
  await page.getByRole('button', { name: 'Foto successiva' }).click();
  await page.getByText('2 / 2', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Chiudi' }).click();
  const list = await page.request.get(`${app.origin}/api/photos`);
  const photos = (await list.json()) as Array<{ id: string }>;
  assert.equal(photos.length, 2);
  const path = `${app.origin}/api/photos/${photos[0]!.id}`;
  const preview = await page.request.get(`${path}?thumb`);
  assert.equal(preview.headers()['content-type'], 'image/webp');
  assert.match(preview.headers()['cache-control'] ?? '', /no-store/);
  await page.getByRole('button', { name: 'Esci' }).click();
  await page.getByRole('button', { name: 'Accedi', exact: true }).waitFor();
  assert.equal((await page.request.get(path)).status(), HTTP_UNAUTHORIZED);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'artifacts/login-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Accedi', exact: true }).click();
  await page
    .getByText(/2 foto ·/)
    .first()
    .waitFor();
  const second = await virtualPasskeyBrowser({ headless: true });
  try {
    await second.page.goto(app.origin);
    await second.page.getByRole('button', { name: registration }).click();
    await second.page.getByRole('button', { name: 'Aggiungi foto' }).waitFor();
    assert.deepEqual(await (await second.page.request.get(`${app.origin}/api/photos`)).json(), []);
    assert.equal((await second.page.request.get(path)).status(), HTTP_NOT_FOUND);
    assert.equal((await second.page.request.get(`${path}?thumb`)).status(), HTTP_NOT_FOUND);
    assert.equal(
      (await second.page.request.delete(path, { headers: { origin: app.origin } })).status(),
      HTTP_NOT_FOUND,
    );
  } finally {
    await second.close();
  }
  const forged = await page.request.delete(path, {
    headers: { origin: 'https://untrusted.invalid' },
  });
  assert.equal(forged.status(), HTTP_FORBIDDEN);
  await page.getByRole('link', { name: 'Rullino' }).click();
  await page.locator('.tiles button').first().click();
  await page.locator('#delete').click();
  await page.locator('#remove').click();
  await page.getByText('Foto eliminata', { exact: true }).waitFor();
  assert.equal(await page.locator('.tiles button').count(), 1);
  console.log(
    'Passkeys, uploads, deduplication, gallery, sign-in, isolation, origin validation and deletion passed.',
  );
} catch (error) {
  console.error((await browser?.page.locator('body').innerText())?.slice(0, maxLogLength));
  await browser?.page.screenshot({ path: 'artifacts/failure.png', fullPage: true });
  throw error;
} finally {
  await browser?.close();
  await app.stop();
}
