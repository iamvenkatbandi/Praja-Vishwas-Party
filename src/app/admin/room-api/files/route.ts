import { NextResponse, type NextRequest } from "next/server";
import { currentAdmin } from "@/lib/auth";
import * as chat from "@/lib/chat";

export const dynamic = "force-dynamic";

/** Upload one attachment (max 4 MB). It is linked to a message when the message is sent. */
export async function POST(req: NextRequest) {
  const u = await currentAdmin();
  if (!u) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const fd = await req.formData().catch(() => null);
  const file = fd?.get("file");
  const channel = String(fd?.get("channel") || "");
  if (!(file instanceof File)) return NextResponse.json({ error: "empty" }, { status: 400 });
  try {
    return NextResponse.json({ file: await chat.saveFile(u, await chat.team(), channel, file) });
  } catch (e) {
    if (e instanceof chat.ChatError) return NextResponse.json({ error: e.code }, { status: e.status });
    console.error("team room upload", e);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
