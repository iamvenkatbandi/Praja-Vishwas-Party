import { NextResponse, type NextRequest } from "next/server";
import { read } from "@/lib/db";
import { currentAdmin, roleLabels } from "@/lib/auth";
import { canJoin } from "@/lib/rooms";
import { addMessage, listMessages } from "@/lib/chat";

export const dynamic = "force-dynamic";

async function guard(room: string | null) {
  const u = await currentAdmin();
  if (!u) return { error: NextResponse.json({ error: "signed_out" }, { status: 401 }) };
  const team = await read((db) => db.admins);
  if (!room || !canJoin(u, room, team)) return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  return { u };
}

export async function GET(req: NextRequest) {
  const room = req.nextUrl.searchParams.get("room");
  const g = await guard(room);
  if ("error" in g) return g.error;
  const after = req.nextUrl.searchParams.get("after") || undefined;
  return NextResponse.json({ messages: await listMessages(room!, after) }, { headers: { "Cache-Control": "no-store" } });
}

const hits = new Map<string, number[]>();

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { room?: string; body?: string } | null;
  const g = await guard(body?.room ?? null);
  if ("error" in g) return g.error;
  const text = String(body?.body || "").trim().slice(0, 4000);
  if (!text) return NextResponse.json({ error: "empty" }, { status: 400 });
  const t = Date.now();
  const recent = (hits.get(g.u.id) || []).filter((x) => t - x < 60_000);
  if (recent.length >= 30) return NextResponse.json({ error: "slow_down" }, { status: 429 });
  recent.push(t);
  hits.set(g.u.id, recent);
  const msg = await addMessage({ room: body!.room!, by: g.u.id, byName: g.u.name, byRole: roleLabels[g.u.role], body: text });
  return NextResponse.json({ message: msg });
}
