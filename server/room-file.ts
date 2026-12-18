import { currentAdmin } from "./auth";
import * as chat from "./chat";


const INLINE = /^(image\/(png|jpe?g|gif|webp|avif)|application\/pdf|audio\/|video\/)/;

/** Serve an attachment to team members who can read its channel. */
export async function GET(req: Request, id: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  try {
    const f = await chat.loadFile(u, await chat.team(), id);
    const inline = INLINE.test(f.type) && new URL(req.url).searchParams.get("download") !== "1";
    return new Response(new Uint8Array(f.data), {
      headers: {
        "Content-Type": inline ? f.type : "application/octet-stream",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (e) {
    if (e instanceof chat.ChatError) return Response.json({ error: e.code }, { status: e.status });
    throw e;
  }
}
