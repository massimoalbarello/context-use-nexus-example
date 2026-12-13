import { statfs } from "node:fs/promises";
import { isEmbeddableAssetMedia } from "@context-use/context-use/client";
// createContextUse hosts one owner. Nexus gives each browser a separate vault,
// so this adapter uses the pinned package's owner-scoped repositories directly.
import { createSqliteDatabase } from "context-assets/db/client.ts";
import { runMigrations } from "context-assets/db/migrate.ts";
import { createLocalStorage } from "context-assets/lib/storage/client.ts";
import { AssetsRepository } from "context-assets/repositories/assets/repository.ts";

const limit = 250;
const mime = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

export function hash(input: string | Uint8Array) {
  return new Bun.CryptoHasher("sha256").update(input).digest("hex");
}

export async function openVault(dataFolder: string) {
  const db = await createSqliteDatabase({ dataFolder });
  await runMigrations({ db });
  const assets = new AssetsRepository(db);
  const storage = createLocalStorage({ dataFolder });

  async function list(ownerId: string) {
    const { items } = await assets.list({ ownerId, limit, offset: 0 });
    return items.map(({ readableId: id, name: date }) => ({ id, date }));
  }

  async function save(ownerId: string, date: string, bytes: Uint8Array<ArrayBuffer>) {
    const contentHash = hash(bytes);
    const readableId = hash(ownerId + contentHash);
    const existing = await assets.find({ ownerId, readableId });
    if (existing) return Response.json({ id: readableId, date: existing.name });
    const { total } = await assets.list({ ownerId, limit: 1, offset: 0 });
    const disk = await statfs(dataFolder);
    if (total >= limit || disk.bavail * disk.bsize < 512 * 1024 ** 2) {
      return new Response("Spazio esaurito. Elimina qualche foto e riprova.", { status: 507 });
    }

    let mediaType: string, extension: string, preview: Blob;
    try {
      const photo = new Bun.Image(bytes, { maxPixels: 8_000_000 });
      const { format } = await photo.metadata();
      if (!(format in mime)) throw new Error("Unsupported format");
      mediaType = mime[format as keyof typeof mime];
      if (!isEmbeddableAssetMedia(mediaType)) throw new Error("Unsupported asset");
      extension = format === "jpeg" ? "jpg" : format;
      preview = await photo.resize(440, 440, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 83 }).blob();
    } catch {
      return new Response("Immagine non valida o troppo grande.", { status: 415 });
    }

    // A browser's random key never leaves its cookie. Its hash owns the assets.
    const now = new Date().toISOString();
    await db`insert or ignore into auth_user (id, name, email, emailVerified, createdAt, updatedAt)
      values (${ownerId}, 'Vault', ${ownerId + "@nexus.invalid"}, 0, ${now}, ${now})`;
    const id = Bun.randomUUIDv7();
    const storageKey = `${ownerId}/assets/${id}/content.${extension}`;
    try {
      await storage.write(storageKey, new Blob([bytes], { type: mediaType }));
      await storage.write(storageKey + ".webp", preview);
      // Use the capture day as the asset's title. Original filenames stay on device.
      const result = await assets.create({
        id, ownerId, readableId, name: date, mediaType, extension, storageKey,
        sizeBytes: bytes.length, contentHash, createdAt: now, updatedAt: now,
        change: { clientName: "Nexus", message: "Foto aggiunta al Vault" },
      });
      if (result.state !== "created") throw new Error("Asset name conflict");
    } catch (error) {
      await Promise.allSettled([storage.delete(storageKey), storage.delete(storageKey + ".webp")]);
      throw error;
    }
    return Response.json({ id: readableId, date }, { status: 201 });
  }

  async function read(ownerId: string, readableId: string, thumbnail: boolean) {
    const asset = await assets.find({ ownerId, readableId });
    if (!asset) return new Response(null, { status: 404 });
    const file = storage.file(asset.storageKey + (thumbnail ? ".webp" : ""));
    return new Response(file, { headers: { "Content-Type": thumbnail ? "image/webp" : asset.mediaType } });
  }

  async function remove(ownerId: string, readableId: string) {
    const asset = await assets.find({ ownerId, readableId });
    if (!asset) return new Response(null, { status: 404 });
    // Context Use supports archiving. A delete in Nexus also removes both files.
    await db.begin(async (tx) => {
      await tx`delete from hypermedia_search_document where owner_id = ${ownerId}
        and resource_type = 'asset' and readable_id = ${readableId}`;
      await tx`delete from resource_change where owner_id = ${ownerId}
        and resource_type = 'asset' and readable_id = ${readableId}`;
      await tx`delete from asset where owner_id = ${ownerId} and id = ${asset.id}`;
    });
    await storage.delete(asset.storageKey);
    await storage.delete(asset.storageKey + ".webp");
    return new Response(null, { status: 204 });
  }

  return { list, save, read, remove, close: () => db.close() };
}
