// Puts PostgREST, Auth and a stand-in file store behind one address, as Supabase does, and writes the
// throwaway keys for this run. LOCAL TESTING ONLY.
import { createHmac, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import http from "node:http";

const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
function key(role) {
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role, iss: "local", exp: Math.floor(Date.now() / 1000) + 86400 })}`;
  return `${body}.${createHmac("sha256", process.env.SECRET).update(body).digest("base64url")}`;
}
const ROUTES = [
  ["/auth/v1", 54391],
  ["/rest/v1", 54390],
];
// A tiny stand-in for Supabase Storage: just the calls this app makes, kept in
// memory. It checks tokens, file type and size as the real private store is
// set up to do, but it is NOT the real thing.
const STORES = { "listing-files": ["application/pdf", 10485760], "project-photos": ["image/jpeg", 5242880] };
const rules = (path) => STORES[path.split("/")[0]] ?? ["nothing", 0];
const files = new Map();
const tokens = new Map();
const token = (path, use, seconds) => {
  const t = randomUUID();
  tokens.set(t, { path, use, until: Date.now() + seconds * 1000 });
  return t;
};
const allowed = (t, path, use) => {
  const x = tokens.get(t);
  return Boolean(x && x.path === path && x.use === use && x.until > Date.now());
};
const isServer = (req) => {
  try {
    return JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).role === "service_role";
  } catch {
    return false;
  }
};
async function storage(req, res) {
  const url = new URL(req.url, "http://x");
  const p = decodeURIComponent(url.pathname.slice("/storage/v1/".length));
  const reply = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  let m;
  if ((m = p.match(/^object\/upload\/sign\/(.+)$/))) {
    if (req.method === "POST") return isServer(req) ? reply(200, { url: `/object/upload/sign/${m[1]}?token=${token(m[1], "put", 7200)}` }) : reply(400, { message: "refused" });
    if (!allowed(url.searchParams.get("token"), m[1], "put") || files.has(m[1])) return reply(400, { message: "refused" });
    const file = [...(await new Response(body, { headers: { "content-type": req.headers["content-type"] } }).formData()).values()].find((v) => typeof v !== "string");
    if (!file || file.type !== rules(m[1])[0] || file.size > rules(m[1])[1]) return reply(400, { message: "type or size refused" });
    files.set(m[1], Buffer.from(await file.arrayBuffer()));
    return reply(200, { Key: m[1] });
  }
  if ((m = p.match(/^object\/sign\/(.+)$/))) {
    if (req.method === "POST") return isServer(req) && files.has(m[1]) ? reply(200, { signedURL: `/object/sign/${m[1]}?token=${token(m[1], "get", JSON.parse(body).expiresIn)}` }) : reply(400, { message: "refused" });
    if (!allowed(url.searchParams.get("token"), m[1], "get") || !files.has(m[1])) return reply(400, { message: "refused" });
    return res.writeHead(200, { "content-type": "application/pdf", "content-disposition": `attachment; filename="${url.searchParams.get("download") ?? "file.pdf"}"` }).end(files.get(m[1]));
  }
  if (!isServer(req)) return reply(400, { message: "refused" });
  if (req.method === "DELETE" && (m = p.match(/^object\/([^/]+)$/))) {
    const gone = JSON.parse(body).prefixes.filter((x) => files.delete(`${m[1]}/${x}`));
    return reply(200, gone.map((name) => ({ name })));
  }
  if (req.method === "GET" && (m = p.match(/^object\/(.+)$/)) && files.has(m[1])) return res.writeHead(200, { "content-type": rules(m[1])[0] }).end(files.get(m[1]));
  return reply(400, { message: "not found" });
}
http
  .createServer((req, res) => {
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-headers", req.headers["access-control-request-headers"] ?? "*");
    res.setHeader("access-control-allow-methods", "*");
    if (req.method === "OPTIONS") return res.writeHead(204).end();
    if (req.url.startsWith("/storage/v1/")) return void storage(req, res).catch(() => res.writeHead(500).end());
    const route = ROUTES.find(([p]) => req.url.startsWith(p));
    if (!route) return res.writeHead(404).end();
    const headers = { ...req.headers };
    if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`;
    const up = http.request({ host: "127.0.0.1", port: route[1], path: req.url.slice(route[0].length) || "/", method: req.method, headers }, (r) => {
      const h = Object.fromEntries(Object.entries(r.headers).filter(([k]) => !k.startsWith("access-control-")));
      res.writeHead(r.statusCode, h);
      r.pipe(res);
    });
    up.on("error", () => res.writeHead(502).end());
    req.pipe(up);
  })
  .listen(54321, "127.0.0.1", () =>
    writeFileSync(process.env.OUT, `NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${key("anon")}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=\nSUPABASE_SERVICE_ROLE_KEY=${key("service_role")}\nNEXT_PUBLIC_SITE_URL=http://localhost:3200\n`, { mode: 0o600 }),
  );
