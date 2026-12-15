export class ApiError extends Error {
  constructor(public code: string, public status: number) { super(code); }
}

async function handle<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new ApiError("signed_out", 401);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error || "server", res.status);
  return data as T;
}

export function get<T>(params: Record<string, string | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  return fetch(`/admin/room-api/chat?${q}`, { cache: "no-store" }).then((r) => handle<T>(r));
}

export function act<T = { ok: true }>(action: string, body: Record<string, unknown> = {}) {
  return fetch("/admin/room-api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...body }) }).then((r) => handle<T>(r));
}

export function upload(channel: string, file: File) {
  const fd = new FormData();
  fd.set("channel", channel);
  fd.set("file", file);
  return fetch("/admin/room-api/files", { method: "POST", body: fd }).then((r) => handle<{ file: { id: string; name: string; size: number; type: string } }>(r));
}

export const errorText = (e: unknown) => {
  const code = e instanceof ApiError ? e.code : "";
  return (
    {
      slow_down: "You are sending too fast. Wait a moment.",
      archived: "This channel is archived.",
      too_big: "That file is bigger than 4 MB.",
      name_taken: "A channel with that name already exists.",
      bad_name: "Use lowercase letters, numbers, - or _ (up to 40).",
      forbidden: "You do not have access to do that.",
      needs_database: "The team room needs the database to be connected.",
      not_found: "That message or channel no longer exists.",
    } as Record<string, string>
  )[code] || "Something went wrong. Try again.";
};
