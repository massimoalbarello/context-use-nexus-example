import { test, expect, afterAll, beforeAll } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { start } from "../server";

const folder = await mkdtemp(join(tmpdir(), "nexus-"));
const sample = Bun.file(join(import.meta.dir, "../web/examples/1470770841072-f978cf4d019e.jpg"));
let app: Awaited<ReturnType<typeof start>>;
const request = (path = "", options?: RequestInit) =>
  fetch(new URL("/api/photos" + path, app.server.url), options);
async function session() {
  const res = await request();
  expect(await res.json()).toEqual([]);
  return res.headers.get("set-cookie")!.split(";")[0]!;
}
beforeAll(async () => { app = await start(folder, 0, false); });
afterAll(async () => {
  await app.close();
  await rm(folder, { recursive: true, force: true });
});

test("accepts images once, persists them, isolates browsers and deletes both sizes", async () => {
  const headers = { cookie: await session(), "X-Nexus": "1" };
  const second = { cookie: await session(), "X-Nexus": "1" };
  const upload = () => request("?date=2022-08-02", { method: "POST", headers, body: sample });
  const response = await upload();
  expect(response.status).toBe(201);
  const entry = await response.json() as { id: string; date: string };
  expect(entry.date).toBe("2022-08-02");
  const repeat = await upload();
  expect(repeat.status).toBe(200);
  expect(await repeat.json()).toEqual(entry);
  await app.close();
  app = await start(folder, 0, false);
  expect(await (await request("", { headers })).json()).toEqual([entry]);
  const path = "/" + entry.id;
  const original = await request(path, { headers });
  expect(await original.bytes()).toEqual(await sample.bytes());
  const thumb = await request(path + "?thumb", { headers });
  expect(thumb.headers.get("content-type")).toBe("image/webp");
  expect((await new Bun.Image(await thumb.bytes()).metadata()).width).toBe(440);

  expect(await (await request("", { headers: second })).json()).toEqual([]);
  expect((await request(path, { headers: second })).status).toBe(404);
  expect((await request(path, { method: "DELETE", headers: second })).status).toBe(404);
  expect((await request(path, { method: "DELETE", headers })).status).toBe(204);
  expect((await request(path, { headers })).status).toBe(404);
  expect((await request(path + "?thumb", { headers })).status).toBe(404);
  expect([...new Bun.Glob("objects/**/*").scanSync({ cwd: folder, onlyFiles: true })]).toHaveLength(0);
});

test("rejects missing cookies, forged forms, invalid dates and invalid photo bytes", async () => {
  const cookie = await session();
  const post = (headers: Record<string, string>, date = "2026-01-14") =>
    request("?date=" + date, { method: "POST", headers, body: "invalid" });
  expect((await post({})).status).toBe(401);
  expect((await post({ cookie })).status).toBe(403);
  expect((await post({ cookie, "X-Nexus": "1" }, "2023-02-29")).status).toBe(400);
  expect((await post({ cookie, "X-Nexus": "1" })).status).toBe(415);
});
