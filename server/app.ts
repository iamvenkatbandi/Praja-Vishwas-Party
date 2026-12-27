import { runWithRequest, Redirect, NotFound } from "./http";
import { actions } from "./actions";
import { views } from "./views";
import * as exportCsv from "./export";
import * as room from "./room";
import * as roomUpload from "./room-upload";
import * as roomFile from "./room-file";
import * as roomToken from "./room-token";
import * as photos from "./photos";
import * as presentations from "./presentations";
import * as legal from "./legal";
import * as farmers from "./farmers";
import * as students from "./students";
import * as youth from "./youth";
import * as professionals from "./professionals";
import * as women from "./women";
import * as traders from "./traders";
import * as workers from "./workers";
import * as social from "./social";

/*
 * The whole back end is one function: /api/*.
 *   POST /api/rpc/:name        form actions (sign-ups, OTP, control-room changes)
 *   GET  /api/view/:name       data for a page
 *   GET  /api/admin/export     member CSV (founder only)
 *   GET  /api/admin/photos/:id  a member's photo (staff who may see that member)
 *   /api/admin/presentation-pictures  pictures in saved presentations (staff)
 *   GET  /api/admin/legal-files/:case/:proof  proof in a legal case (the people working on it)
 *   GET  /api/admin/farmers-files/:record/:file  photos and papers of a farmer's problem (the people working on it)
 *   GET  /api/admin/students-files/:record/:file  photos and papers of a student's problem (the people working on it)
 *   GET  /api/admin/youth-files/:record/:file  photos and papers of a youth problem (the people working on it)
 *   GET  /api/admin/women-files/:record/:file  papers of a problem of the Women's Wing (the people working on it)
 *   GET  /api/admin/workers-files/:record/:file  papers of a problem of the Workers' Wing (the people working on it)
 *   GET  /api/admin/traders-files/:record/:file  papers of a problem of the Traders' Wing (the people working on it)
 *   GET  /api/admin/professionals-files/:record/:file  papers of a question for an expert (the people working on it)
 *   /api/admin/social-pictures/:post  pictures of a social media post (the people who may see that post)
 *   GET  /api/local-pictures/:post/:picture  pictures for the phone page of a mandal or village (its secret code)
 *   /api/admin/room/...        team room chat, files and call tokens
 */

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200, headers: Record<string, string> = noStore) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });

type Handler = (req: Request, params: Record<string, string>) => Promise<Response>;

const routes: [string, RegExp, Handler][] = [
  ["POST", /^\/api\/rpc\/([\w.]+)$/, (req, p) => rpc(req, p[1])],
  ["GET", /^\/api\/view\/([\w.-]+)$/, (req, p) => view(req, p[1])],
  ["GET", /^\/api\/admin\/export$/, (req) => exportCsv.GET(req)],
  ["GET", /^\/api\/admin\/photos\/([\w-]+)$/, (req, p) => photos.GET(req, p[1])],
  ["POST", /^\/api\/admin\/presentation-pictures$/, (req) => presentations.POST(req)],
  ["GET", /^\/api\/admin\/presentation-pictures\/(\w+)$/, (req, p) => presentations.GET(req, p[1])],
  ["GET", /^\/api\/admin\/legal-files\/([\w-]+)\/([\w-]+)$/, (req, p) => legal.GET(req, p[1], p[2])],
  ["GET", /^\/api\/admin\/farmers-files\/([\w-]+)\/([\w-]+)$/, (req, p) => farmers.GET(req, p[1], p[2])],
  ["GET", /^\/api\/admin\/students-files\/([\w-]+)\/([\w-]+)$/, (req, p) => students.GET(req, p[1], p[2])],
  ["GET", /^\/api\/admin\/youth-files\/([\w-]+)\/([\w-]+)$/, (req, p) => youth.GET(req, p[1], p[2])],
  ["GET", /^\/api\/admin\/professionals-files\/([\w-]+)\/([\w-]+)$/, (req, p) => professionals.GET(req, p[1], p[2])],
  ["GET", /^\/api\/admin\/women-files\/([\w-]+)\/([\w-]+)$/, (req, p) => women.GET(req, p[1], p[2])],
  ["GET", /^\/api\/admin\/workers-files\/([\w-]+)\/([\w-]+)$/, (req, p) => workers.GET(req, p[1], p[2])],
  ["GET", /^\/api\/admin\/traders-files\/([\w-]+)\/([\w-]+)$/, (req, p) => traders.GET(req, p[1], p[2])],
  ["POST", /^\/api\/admin\/social-pictures\/([\w-]+)$/, (req, p) => social.POST(req, p[1])],
  ["GET", /^\/api\/admin\/social-pictures\/([\w-]+)\/([\w-]+)$/, (req, p) => social.GET(req, p[1], p[2])],
  ["GET", /^\/api\/local-pictures\/([\w-]+)\/([\w-]+)$/, (req, p) => social.localGET(req, p[1], p[2])],
  ["GET", /^\/api\/admin\/room\/chat$/, (req) => room.GET(req)],
  ["POST", /^\/api\/admin\/room\/chat$/, (req) => room.POST(req)],
  ["POST", /^\/api\/admin\/room\/files$/, (req) => roomUpload.POST(req)],
  ["GET", /^\/api\/admin\/room\/files\/([\w-]+)$/, (req, p) => roomFile.GET(req, p[1])],
  ["GET", /^\/api\/admin\/room\/token$/, (req) => roomToken.GET(req)],
];

/** Blocks form posts from other websites (the same check Next.js made for server actions). */
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const method = req.method === "HEAD" ? "GET" : req.method;
  let wrongMethod = false;
  for (const [m, re, h] of routes) {
    const match = url.pathname.match(re);
    if (!match) continue;
    if (m !== method) {
      wrongMethod = true;
      continue;
    }
    if (method !== "GET" && !sameOrigin(req)) return json({ error: "forbidden" }, 403);
    try {
      const { result, setCookies } = await runWithRequest(req, () => h(req, { ...match } as unknown as Record<string, string>));
      for (const c of setCookies) result.headers.append("Set-Cookie", c);
      return result;
    } catch (e) {
      console.error("api", url.pathname, e);
      return json({ error: "server" }, 500);
    }
  }
  return wrongMethod ? json({ error: "method" }, 405) : json({ error: "not_found" }, 404);
}

/* ---------- Form actions ---------- */
async function rpc(req: Request, name: string) {
  const fn = Object.hasOwn(actions, name) ? (actions as Record<string, (...a: unknown[]) => Promise<unknown>>)[name] : undefined;
  if (!fn) return json({ error: "not_found" }, 404);
  const body = await req.formData().catch(() => null);
  if (!body) return json({ error: "bad_request" }, 400);
  let args: unknown[];
  try {
    const raw = JSON.parse(String(body.get("__args") || "[]"));
    if (!Array.isArray(raw)) throw new Error("args");
    const fd = new FormData();
    for (const [k, v] of body.entries()) if (k !== "__args") fd.append(k, v);
    args = raw.map((a) => (a && typeof a === "object" && "$fd" in a ? fd : a));
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  try {
    return json({ result: (await fn(...args)) ?? null });
  } catch (e) {
    if (e instanceof Redirect) return json({ redirect: e.to });
    if (e instanceof NotFound) return json({ notFound: true }, 404);
    throw e;
  }
}

/* ---------- Page data ---------- */
async function view(req: Request, name: string) {
  const fn = Object.hasOwn(views, name) ? views[name] : undefined;
  if (!fn) return json({ error: "not_found" }, 404);
  const q = new URL(req.url).searchParams;
  // Public pages may be cached for a minute by Vercel's CDN; the control room never.
  const cache = name.startsWith("site.") ? { "Cache-Control": "public, max-age=0, s-maxage=60" } : noStore;
  try {
    return json({ data: await fn(q) }, 200, cache);
  } catch (e) {
    if (e instanceof Redirect) return json({ redirect: e.to }, 200, noStore);
    if (e instanceof NotFound) return json({ notFound: true }, 404, noStore);
    throw e;
  }
}
