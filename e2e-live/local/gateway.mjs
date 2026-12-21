// Puts PostgREST and Auth behind one address, as Supabase does, and writes the
// throwaway keys for this run. LOCAL TESTING ONLY.
import { createHmac } from "node:crypto";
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
http
  .createServer((req, res) => {
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-headers", req.headers["access-control-request-headers"] ?? "*");
    res.setHeader("access-control-allow-methods", "*");
    if (req.method === "OPTIONS") return res.writeHead(204).end();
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
