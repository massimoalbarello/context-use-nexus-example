# Nexus · Context Use example

A small photo app built on the [Bun full-stack template](https://github.com/massimoalbarello/bun-full-stack-template). Sign in with a passkey, pick photos from your library and browse them by year on a circular timeline. Nexus uses [Context Use from npm](https://www.npmjs.com/package/@context-use/context-use) in the same Bun process. It needs no Open Sync or separate Context Use server.

[![Deploy your own on nibrun](.github/assets/deploy-your-own.svg)](https://app.nibrun.com/deploy?name=nexus&binary=https%3A%2F%2Fgithub.com%2Fmassimoalbarello%2Fcontext-use-nexus-example%2Freleases%2Fdownload%2Fnibrun-latest%2Fapp&port=3000&minimal)

Choose **Deploy nexus** to get your own instance with persistent storage. The button uses the [prebuilt Linux executable](https://github.com/massimoalbarello/context-use-nexus-example/releases/tag/nibrun-latest). Each successful [build and browser check on main](.github/workflows/build.yml) refreshes the download for new deployments. Existing instances stay on their current version.

[Minimal API example](apps/web/backend/test/embedded.test.ts) · [Photo repository](apps/web/backend/src/repositories/photos/repository.ts) · [Passkey accounts](apps/web/backend/src/lib/auth/better-auth.ts)

![Nexus showing sample photos arranged on rings by year and month](docs/nexus.png)

## Run locally

Use [Bun](https://bun.sh/) 1.4.0 and Node 24.

```sh
git clone https://github.com/massimoalbarello/context-use-nexus-example.git
cd context-use-nexus-example
bun install --frozen-lockfile
bun run dev
```

Open [localhost:5173](http://localhost:5173), choose **Crea account con passkey** and follow your device’s prompt. Choose **Aggiungi foto** or drop photos onto the page. The first upload replaces the examples. Open a photo in **Anelli** or **Rullino**. To return after signing out, choose **Accedi** with the same passkey.

## Embed Context Use in a Bun app

For a single owner, start with the public entry point. [The runnable test](apps/web/backend/test/embedded.test.ts) opens a temporary store, sends a request directly to the embedded app and closes it.

```ts
import { createContextUse } from "@context-use/context-use";

const publicUrl = new URL("http://localhost:3000");
const context = await createContextUse({
  dataDirectory: "./data/example",
  publicUrl,
  authPages: { login: "/login", consent: "/consent" },
});

try {
  const response = await context.app.fetch(new Request(new URL("/api/health", publicUrl)));
  console.log(await response.json());
} finally {
  await context.close();
}
```

The health check runs in process. A host that handles interactive authentication supplies the login and consent pages. Keep the context open across requests and close it on shutdown.

## How Nexus uses Context Use with multiple accounts

The package’s public entry point supports a single owner. Nexus uses the template’s Better Auth passkey accounts and the owner-scoped asset modules shipped in the npm package. **Those modules and tables are internal APIs.** This example pins `@context-use/context-use` to `0.1.0-beta.1563`. Review the [import mapping](apps/web/tsconfig.json) and run the tests when upgrading.

1. [The server](apps/web/backend/src/main.ts) opens one SQLite database using Bun SQL. The Context Use migrations include the authentication tables used by the template.
2. [The browser](apps/web/frontend/src/lib/prepare.ts) reads the capture date or falls back to the file’s modification date. It uploads a JPEG copy up to 2560 pixels on the long edge, without the original filename or EXIF.
3. [The Elysia routes](apps/web/backend/src/routes/api/photos/controller.ts) take the owner ID from the verified session. [The photo service](apps/web/backend/src/services/photos/service.ts) checks for duplicates within that account and creates a WebP thumbnail.
4. [The repository](apps/web/backend/src/repositories/photos/repository.ts) stores both files locally and calls `AssetsRepository.create`, `list` and `find`. It uses [generated Bun SQL queries](apps/web/backend/src/queries.gen.ts) for quota checks and deletion. Deleting a photo removes the asset, its search and history entries, and both files.

## Data and access

Use non-sensitive photos for this example. Anyone with the URL can create an account. Each account can store up to 250 photos. The server operator can read the files. Passkeys work on localhost or HTTPS, and there is no email recovery. Keep the deployment hostname stable.

Development data lives in `apps/web/data`. The standalone executable uses `./data` and nibrun uses `/app/data`. Back up the whole directory, including `app.db`, `objects/` and `.better-auth-secret`. See [environment settings](apps/web/.env.example) for overrides.

**Upgrading from v0.1.0** — The earlier version identified vaults by a browser cookie. Registering a passkey creates a new account and does not claim those photos. Keep the old instance and its data until you have copied your photos into the new account.

## Test and build

```sh
bun run check:all
bun run test
bun --cwd packages/browser-testing playwright install chromium
bun run test:browser
bun run build
bun run test:binary
./apps/web/dist/app
```

[Browser tests](scripts/test-browser.ts) register two accounts with virtual passkeys and check uploads, gallery navigation, sign-in, isolation and deletion. [Storage tests](apps/web/backend/test/photos.test.ts) reopen the database and check both image sizes.

The [build script](apps/web/scripts/build.ts) uses `getContextUseBuildOptions()` to embed migrations alongside the interface, fonts and sample photos. Open the local executable at [localhost:3000](http://localhost:3000). To build for Linux x64, run `bun run build:linux`. To build and deploy under your own name with the [nibrun CLI](https://nibrun.com/), run `bun run deploy --new my-photo-vault` after signing in.

## Credits

The interface is inspired by [Nexus](https://ilmionexus.com/). Sample images come from Unsplash ([lake](https://images.unsplash.com/photo-1470770841072-f978cf4d019e), [sunset](https://images.unsplash.com/photo-1511895426328-dc8714191300), [surf](https://images.unsplash.com/photo-1502680390469-be75c86b636f), [portrait](https://images.unsplash.com/photo-1517841905240-472988babdf9)). Fonts are Source Serif 4 and Inter via Fontsource.

<details>
<summary>License for code from the Bun full-stack template</summary>

Source [massimoalbarello/bun-full-stack-template at d091a95](https://github.com/massimoalbarello/bun-full-stack-template/tree/d091a956e21f45ff91cd2baa5ebe76c4f1706fb7).

```text
MIT License

Copyright (c) [year] [fullname]

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

</details>
