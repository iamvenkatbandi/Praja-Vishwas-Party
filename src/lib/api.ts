import { QueryClient, useSuspenseQuery } from "@tanstack/react-query";
import type { ViewData, ViewName } from "@server/views";

/*
 * How the browser talks to the server (/api, see server/app.ts).
 *  - useView(name, params): page data, cached by React Query.
 *  - action(name): a function that runs a server action; usable as <form action={...}>.
 *    After any action, all page data is refreshed, like Next's revalidatePath did (not with `refresh: false`).
 */

export class NotFoundError extends Error {
  constructor() {
    super("not_found");
  }
}
/** The server sent the browser elsewhere (for example to the sign-in page); nothing to show here. */
export class RedirectError extends Error {
  constructor(public to: string) {
    super("redirect");
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, e) => !(e instanceof NotFoundError || e instanceof RedirectError) && count < 1,
    },
  },
});

let go: (to: string) => void = (to) => window.location.assign(to);
/** Lets the router do redirects that come back from the server. */
export function setNavigator(fn: (to: string) => void) {
  go = fn;
}


type Params = Record<string, string | undefined>;

export async function fetchView(name: string, params: Params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const res = await fetch(`/api/view/${name}${q.size ? `?${q}` : ""}`, { credentials: "same-origin" });
  const body = (await res.json().catch(() => ({}))) as { data?: unknown; redirect?: string; notFound?: boolean; error?: string };
  if (body.redirect) {
    go(body.redirect);
    // Forget this answer, so the page loads afresh next time (for example after signing in).
    setTimeout(() => queryClient.removeQueries({ queryKey: [name, params], exact: true }), 0);
    throw new RedirectError(body.redirect);
  }
  if (body.notFound) throw new NotFoundError();
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body.data;
}

export function useView<N extends ViewName>(name: N, params: Params = {}) {
  return useSuspenseQuery({ queryKey: [name, params], queryFn: () => fetchView(name, params) as Promise<ViewData<N>> }).data;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function action<F extends (...args: any[]) => Promise<any>>(name: string, { refresh = true, keepalive = false } = {}): F {
  const run = async (...args: unknown[]) => {
    const body = new FormData();
    const encoded = args.map((a) => {
      if (a instanceof FormData) {
        for (const [k, v] of a.entries()) body.append(k, v);
        return { $fd: 1 };
      }
      return a;
    });
    body.set("__args", JSON.stringify(encoded));
    const res = await fetch(`/api/rpc/${name}`, { method: "POST", body, credentials: "same-origin", keepalive });
    const out = (await res.json().catch(() => ({}))) as { result?: unknown; redirect?: string; error?: string };
    if (refresh) await queryClient.invalidateQueries();
    if (out.redirect) {
      go(out.redirect);
      return undefined;
    }
    if (!res.ok) throw new Error(out.error || `HTTP ${res.status}`);
    return out.result;
  };
  return run as F;
}
