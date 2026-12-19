// Bundles the API (server/) into single files, and on Vercel writes the Build Output API
// layout (.vercel/output) so /api/* runs as one Node function in Mumbai (bom1).
import { build } from "esbuild";
import { promises as fs } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "dist/server");

const common = {
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  tsconfig: path.join(root, "tsconfig.server.json"),
  sourcemap: true,
  logLevel: "info",
  // Production rules: Secure cookies and a required SESSION_SECRET.
  define: { "process.env.NODE_ENV": '"production"' },
  // Some dependencies are CommonJS and call require(); give the ESM bundle one.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
};

await build({ ...common, entryPoints: { api: "server/vercel.ts", serve: "server/serve.ts" }, outdir: out, outExtension: { ".js": ".mjs" } });

if (process.env.VERCEL) {
  const vo = path.join(root, ".vercel/output");
  await fs.rm(vo, { recursive: true, force: true });
  await fs.cp(path.join(root, "dist/client"), path.join(vo, "static"), { recursive: true });
  const fn = path.join(vo, "functions/api.func");
  await fs.mkdir(fn, { recursive: true });
  await fs.copyFile(path.join(out, "api.mjs"), path.join(fn, "index.mjs"));
  await fs.writeFile(path.join(fn, "package.json"), JSON.stringify({ type: "module" }));
  await fs.writeFile(
    path.join(fn, ".vc-config.json"),
    JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false, regions: ["bom1"], maxDuration: 30 }, null, 2),
  );
  const security = {
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
  };
  const config = {
    version: 3,
    routes: [
      { src: "/(.*)", headers: security, continue: true },
      { src: "/assets/(.*)", headers: { "Cache-Control": "public, max-age=31536000, immutable" }, continue: true },
      { handle: "filesystem" },
      { src: "^/api/?(.*)$", dest: "/api?__path=$1" },
      // A file from an older build is gone: say so, instead of sending the page in its place.
      { src: "^/assets/.*", status: 404, headers: { "Cache-Control": "no-store" } },
      { src: "/(.*)", dest: "/index.html" },
    ],
  };
  await fs.writeFile(path.join(vo, "config.json"), JSON.stringify(config, null, 2));
  console.log("Wrote .vercel/output");
}
