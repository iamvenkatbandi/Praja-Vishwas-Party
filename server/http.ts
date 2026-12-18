import { AsyncLocalStorage } from "node:async_hooks";

/*
 * Per-request context, so the data and auth code can ask for cookies and headers
 * the same way wherever it runs (Vercel function, local dev server, `npm start`).
 */

type CookieOptions = { httpOnly?: boolean; secure?: boolean; sameSite?: "strict" | "lax" | "none"; path?: string; maxAge?: number };

interface Ctx {
  req: Request;
  cookies: Map<string, string>;
  setCookies: string[];
}

const store = new AsyncLocalStorage<Ctx>();

function parseCookies(header: string | null) {
  const out = new Map<string, string>();
  for (const part of (header || "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (!k) continue;
    try {
      out.set(k, decodeURIComponent(part.slice(i + 1).trim()));
    } catch {
      out.set(k, part.slice(i + 1).trim());
    }
  }
  return out;
}

export function runWithRequest<T>(req: Request, fn: () => Promise<T>) {
  const ctx: Ctx = { req, cookies: parseCookies(req.headers.get("cookie")), setCookies: [] };
  return store.run(ctx, fn).then((result) => ({ result, setCookies: ctx.setCookies }));
}

function ctx() {
  const c = store.getStore();
  if (!c) throw new Error("No request context");
  return c;
}

export async function headers() {
  return ctx().req.headers;
}

export async function cookies() {
  const c = ctx();
  return {
    get(name: string) {
      const value = c.cookies.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set(name: string, value: string, o: CookieOptions = {}) {
      c.cookies.set(name, value);
      const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${o.path || "/"}`];
      if (o.maxAge !== undefined) parts.push(`Max-Age=${o.maxAge}`);
      if (o.httpOnly) parts.push("HttpOnly");
      if (o.secure) parts.push("Secure");
      if (o.sameSite) parts.push(`SameSite=${o.sameSite[0].toUpperCase()}${o.sameSite.slice(1)}`);
      c.setCookies.push(parts.join("; "));
    },
    delete({ name, path }: { name: string; path?: string }) {
      c.cookies.delete(name);
      c.setCookies.push(`${name}=; Path=${path || "/"}; Max-Age=0`);
    },
  };
}

/** Thrown to send the browser somewhere else (the app follows it). */
export class Redirect extends Error {
  constructor(public to: string) {
    super(`redirect ${to}`);
  }
}
export class NotFound extends Error {
  constructor() {
    super("not found");
  }
}

export function redirect(to: string): never {
  throw new Redirect(to);
}
export function notFound(): never {
  throw new NotFound();
}
