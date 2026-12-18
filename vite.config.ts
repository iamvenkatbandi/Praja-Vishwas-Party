import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

const root = path.dirname(new URL(import.meta.url).pathname);

/** In `npm run dev`, serve /api/* from server/ (reloaded on every change), like the Vercel function does in production. */
function api(): Plugin {
  return {
    name: "pvp-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !(req.url === "/api" || req.url.startsWith("/api/"))) return next();
        try {
          const mod = await server.ssrLoadModule("/server/node.ts");
          await mod.nodeHandler(req, res);
        } catch (e) {
          next(e);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // The API in dev reads its settings (DATABASE_URL, SESSION_SECRET, ...) from .env.local, as production reads them from Vercel.
  for (const [k, v] of Object.entries(loadEnv(mode, root, ""))) process.env[k] ??= v;
  return {
    plugins: [react(), tailwindcss(), api()],
    resolve: {
      alias: {
        "@server": path.resolve(root, "server"),
        "@": path.resolve(root, "src"),
      },
    },
    server: { port: 3000 },
    build: {
      outDir: "dist/client",
      sourcemap: true,
      // The LiveKit call screen is big but only loads when a call starts.
      chunkSizeWarningLimit: 800,
    },
  };
});
