import index from "./web/index.html";
import { hash, openVault } from "./vault";

const maxBytes = 10 * 1024 * 1024;
const notFound = () => new Response(null, { status: 404 });

export async function start(dataFolder: string, port: number, hosted: boolean) {
  const vault = await openVault(dataFolder);
  const cookieName = hosted ? "__Host-nexus" : "nexus";
  // One image decoder / SQLite writer at a time on the small Nibrun VM.
  let queue = Promise.resolve();
  let pending = 0;
  function write(job: () => Promise<Response>) {
    if (pending >= 4) return new Response("Riprova tra poco.", { status: 429 });
    pending++;
    const result = queue.then(job);
    queue = result.then(() => {}, () => {}).finally(() => pending--);
    return result;
  }

  async function api(req: Request) {
    const url = new URL(req.url);
    if (url.pathname === "/health" && req.method === "GET") return new Response("ok");
    const route = /^\/api\/photos(?:\/([a-f0-9]{64}))?$/.exec(url.pathname);
    if (!route) return notFound();
    const id = route[1];
    const key = new Bun.CookieMap(req.headers.get("cookie") ?? "").get(cookieName);
    const valid = key && /^[a-f0-9]{64}$/.test(key);
    const listing = req.method === "GET" && !id;
    if (!valid && !listing) return new Response("Ricarica la pagina e abilita i cookie.", { status: 401 });
    const session = valid ? key : crypto.getRandomValues(new Uint8Array(32)).toHex();
    const owner = hash(session);
    if (listing) {
      const headers = new Headers();
      headers.set("Set-Cookie", `${cookieName}=${session}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${hosted ? "; Secure" : ""}`);
      return Response.json(valid ? await vault.list(owner) : [], { headers });
    }
    if (id && req.method === "GET") return vault.read(owner, id, url.searchParams.has("thumb"));
    // Cross-origin forms cannot set this header. No CORS is enabled.
    if (req.headers.get("X-Nexus") !== "1") return new Response(null, { status: 403 });
    if (id && req.method === "DELETE") return write(() => vault.remove(owner, id));
    if (!id && req.method === "POST") {
      const day = url.searchParams.get("date") || "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))
        || new Date(day).toISOString().slice(0, 10) !== day) {
        return new Response("Data non valida.", { status: 400 });
      }
      return write(async () => {
        const bytes = new Uint8Array(await req.arrayBuffer());
        if (bytes.length > maxBytes) return new Response("Foto troppo grande.", { status: 413 });
        return vault.save(owner, day, bytes);
      });
    }
    return notFound();
  }

  const server = Bun.serve({
    port, hostname: hosted ? "0.0.0.0" : "127.0.0.1",
    maxRequestBodySize: maxBytes, development: false,
    routes: { "/": index },
    async fetch(req) {
      const response = await api(req);
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.set("X-Content-Type-Options", "nosniff");
      response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
      return response;
    },
    error(error) {
      console.error(error);
      return new Response("Qualcosa è andato storto. Riprova.", { status: 500 });
    },
  });
  return { server, async close() { await server.stop(true); await queue; await vault.close(); } };
}

if (import.meta.main) {
  const { NIBRUN_DATA_DIR, NIBRUN_HTTP_PORT, DATA_DIR, PORT } = process.env;
  const { server, close } = await start(NIBRUN_DATA_DIR || DATA_DIR || "./data",
    Number(NIBRUN_HTTP_PORT || PORT || 3000), Boolean(NIBRUN_HTTP_PORT));
  console.log(`Nexus — ${server.url}`);
  process.once("SIGTERM", close);
  process.once("SIGINT", close);
}
