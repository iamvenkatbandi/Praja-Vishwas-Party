import { createServer } from "node:http";
import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nodeHandler } from "./node";

/*
 * `npm start`: a small production server for running the built site on any machine.
 * Serves /api/* from the API and everything else from dist/client (index.html for app routes).
 * Vercel does not use this file.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../client");
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain",
};
const security = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
};

const port = Number(process.env.PORT) || 3000;
createServer(async (req, res) => {
  for (const [k, v] of Object.entries(security)) res.setHeader(k, v);
  const pathname = decodeURIComponent(new URL(req.url || "/", "http://x").pathname);
  if (pathname === "/api" || pathname.startsWith("/api/")) return nodeHandler(req, res);
  let file = path.join(root, pathname);
  if (!file.startsWith(root)) file = path.join(root, "index.html");
  const stat = await fs.stat(file).catch(() => null);
  if (!stat || !stat.isFile()) {
    if (pathname.startsWith("/assets/")) {
      // A file from an older build is gone: say so, instead of sending the page in its place.
      res.statusCode = 404;
      return res.end("Not found");
    }
    file = path.join(root, "index.html");
  }
  res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
  res.setHeader("Cache-Control", pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache");
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Praja Vishwas Party site on http://localhost:${port}`));
