import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { handle } from "./app";

/** Turns a Node request into a web Request, runs the API, and writes the Response back. */
export async function nodeHandler(req: IncomingMessage, res: ServerResponse) {
  try {
    const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0] || ((req.socket as { encrypted?: boolean }).encrypted ? "https" : "http");
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "localhost");
    const url = new URL(req.url || "/", `${proto}://${host}`);
    // On Vercel, /api/* is rewritten to the one function as /api?__path=*.
    const rewritten = url.searchParams.get("__path");
    if (rewritten !== null) {
      url.pathname = `/api/${rewritten}`;
      url.searchParams.delete("__path");
    }
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) for (const x of v) headers.append(k, x);
      else headers.set(k, v);
    }
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const request = new Request(url, {
      method: req.method,
      headers,
      body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
      // @ts-expect-error Node needs this for streamed request bodies
      duplex: hasBody ? "half" : undefined,
    });
    const response = await handle(request);
    res.statusCode = response.status;
    const cookies = response.headers.getSetCookie();
    response.headers.forEach((value, key) => {
      if (key !== "set-cookie") res.setHeader(key, value);
    });
    if (cookies.length) res.setHeader("set-cookie", cookies);
    if (!response.body || req.method === "HEAD") return void res.end();
    const buf = Buffer.from(await response.arrayBuffer());
    res.setHeader("content-length", buf.length);
    res.end(buf);
  } catch (e) {
    console.error("api adapter", e);
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  }
}
