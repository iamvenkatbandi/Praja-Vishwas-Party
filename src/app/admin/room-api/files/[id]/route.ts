import { NextResponse, type NextRequest } from "next/server";
import { currentAdmin } from "@/lib/auth";
import * as chat from "@/lib/chat";

export const dynamic = "force-dynamic";

const INLINE = /^(image\/(png|jpe?g|gif|webp|avif)|application\/pdf|audio\/|video\/)/;

/** Serve an attachment to team members who can read its channel. */
export async function GET(req: NextRequest, ctx: RouteContext<"/admin/room-api/files/[id]">) {
  const u = await currentAdmin();
  if (!u) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const f = await chat.loadFile(u, await chat.team(), id);
    const inline = INLINE.test(f.type) && req.nextUrl.searchParams.get("download") !== "1";
    return new NextResponse(new Uint8Array(f.data), {
      headers: {
        "Content-Type": inline ? f.type : "application/octet-stream",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (e) {
    if (e instanceof chat.ChatError) return NextResponse.json({ error: e.code }, { status: e.status });
    throw e;
  }
}
