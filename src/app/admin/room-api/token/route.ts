import { NextResponse, type NextRequest } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { read } from "@/lib/db";
import { currentAdmin } from "@/lib/auth";
import { canJoin } from "@/lib/rooms";

export const dynamic = "force-dynamic";

/** Short-lived LiveKit token for a voice/video call in one team room. */
export async function GET(req: NextRequest) {
  const u = await currentAdmin();
  if (!u) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const room = req.nextUrl.searchParams.get("room");
  const team = await read((db) => db.admins);
  if (!room || !canJoin(u, room, team)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) return NextResponse.json({ error: "calls_not_configured" }, { status: 503 });
  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, { identity: u.id, name: u.name, ttl: "2h" });
  at.addGrant({ room: `pvp-${room.replace(/[^a-zA-Z0-9:_-]/g, "_")}`, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true });
  return NextResponse.json({ token: await at.toJwt(), url: LIVEKIT_URL }, { headers: { "Cache-Control": "no-store" } });
}
