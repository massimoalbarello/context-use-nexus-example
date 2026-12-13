# Nexus · Context Use example

A small Bun photo app that uses [Context Use](https://github.com/massimoalbarello/context-use) as an npm library. Pick photos from a device, explore them on a ring for each year, or browse the gallery. The app stores everything in SQLite and local files. It runs without Open Sync or a separate Context Use server.

[![Deploy on nibrun](https://nibrun.com/button.svg)](https://app.nibrun.com/deploy?name=nexus&binary=https%3A%2F%2Fgithub.com%2Fmassimoalbarello%2Fcontext-use-nexus-example%2Freleases%2Fdownload%2Fv0.1.0%2Fnexus&port=3000&sha256=b7abc2c5ed043847a5e8faf4adee7887e8a4e810d7d917df8a92e8c5c068341f&minimal)

Choose **Deploy nexus** to start your own instance with a fresh vault and persistent storage. The button uses the [prebuilt Linux release](https://github.com/massimoalbarello/context-use-nexus-example/releases/tag/v0.1.0). No local build or API keys are needed.

[Minimal API example](test/embedded.test.ts) · [Photo storage](vault.ts) · [npm package](https://www.npmjs.com/package/@context-use/context-use)

![Nexus showing sample photos arranged on rings by year and month](docs/nexus.png)

## Run it

Use [Bun](https://bun.sh/) 1.4.0 and npm.

```sh
git clone https://github.com/massimoalbarello/context-use-nexus-example.git
cd context-use-nexus-example
npm ci
bun run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Aggiungi foto** or drop photos onto the page. Your first upload replaces the examples. Select a photo in **Anelli** or **Rullino** to open it.

## Embed Context Use in a Bun app

For a single owner, start with the public entry point. [The runnable test](test/embedded.test.ts) opens a temporary store, sends a request directly to the embedded app and closes it.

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

## How Nexus stores a photo

Nexus gives each browser a separate vault. The package's public entry point hosts a single owner, so [the photo adapter](vault.ts) uses owner-scoped modules shipped inside the npm package. **These modules and the underlying tables are internal.** The example pins `@context-use/context-use` to `0.1.0-beta.1563`. Check the [import mapping](tsconfig.json) and run the tests before upgrading.

1. [The browser](web/app.ts) reads the capture date or falls back to the file's modification date. It sends a JPEG copy up to 2560 pixels on the long edge, without the original filename or EXIF.
2. [The server](server.ts) hashes a random browser cookie to derive the owner ID. It passes that ID to every read and write.
3. [The adapter](vault.ts) runs the package migrations, opens local storage and creates an `AssetsRepository`. It saves the photo and a thumbnail, then calls `assets.create` with the capture day as the asset name. A content hash prevents duplicate uploads within a vault.
4. The gallery uses `assets.list` and `assets.find`. Deleting a photo removes its rows from the asset, search and history tables and deletes both files.

## Data and access

Use non-sensitive photos for this example. Anyone with the URL can create a vault. The server operator can read stored files. Each vault holds up to 250 photos. The browser cookie expires one year after the last visit. Clearing cookies or leaving a private session can lose access without deleting the files. There is no account recovery.

## Test and build

```sh
bun run check
bun test
bun run build --host
./dist/nexus-local
```

[The API tests](test/photos.test.ts) cover browser isolation, persistence across restarts, duplicate detection, validation and deletion. Set `DATA_DIR` and `PORT` to override the local defaults of `./data` and `3000`.

[The build script](build.ts) uses `getContextUseBuildOptions()` to embed migrations alongside the interface, fonts and sample photos. To deploy your own Linux x64 binary with the [Nibrun CLI](https://nibrun.com/), run the following from the project directory.

```sh
bun run build
nib run ./dist/nexus --name my-photo-vault --port 3000
```

## Credits

The interface is inspired by [Nexus](https://ilmionexus.com/). Sample images come from Unsplash ([lake](https://images.unsplash.com/photo-1470770841072-f978cf4d019e), [sunset](https://images.unsplash.com/photo-1511895426328-dc8714191300), [surf](https://images.unsplash.com/photo-1502680390469-be75c86b636f), [portrait](https://images.unsplash.com/photo-1517841905240-472988babdf9)). Fonts are Source Serif 4 and Inter via Fontsource.
