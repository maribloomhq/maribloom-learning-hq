import fs from "node:fs";
import http from "node:http";
import { pathToFileURL } from "node:url";

const TYPES = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", woff2: "font/woff2", png: "image/png", txt: "text/plain; charset=utf-8", webmanifest: "application/manifest+json" };
const HEADERS = {
  // Nothing on the page may contact any other site.
  "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Cache-Control": "no-cache",
};

// Every file is read once at start, so a request can only ever reach these files.
const dir = new URL("./public/", import.meta.url);
const files = new Map(fs.readdirSync(dir).map((name) => [`/${name}`, { type: TYPES[name.split(".").pop()], body: fs.readFileSync(new URL(name, dir)) }]));
files.set("/", files.get("/index.html"));
files.set("/health", { type: TYPES.txt, body: "ok" });

export const server = http.createServer((req, res) => {
  const file = files.get(req.url.split("?")[0]);
  const status = !["GET", "HEAD"].includes(req.method) ? 405 : file ? 200 : 404;
  res.writeHead(status, { ...HEADERS, "Content-Type": status === 200 ? file.type : TYPES.txt });
  res.end(req.method === "HEAD" ? undefined : status === 200 ? file.body : "Not found");
});

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, "0.0.0.0", () => console.log(`Jarvis Lab is listening on port ${port}`));
  process.on("SIGTERM", () => server.close(() => process.exit(0)));
}
