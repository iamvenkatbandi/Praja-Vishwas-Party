import { AccessToken } from "livekit-server-sdk";
import { currentAdmin } from "./auth";
import { canUseChannel, team } from "./chat";


/** Short-lived LiveKit token for a voice/video call in one team room. */
export async function GET(req: Request) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const room = new URL(req.url).searchParams.get("room");
  if (!room || !(await canUseChannel(u, await team(), room))) return Response.json({ error: "forbidden" }, { status: 403 });
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) return Response.json({ error: "calls_not_configured" }, { status: 503 });
  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, { identity: u.id, name: u.name, ttl: "2h" });
  at.addGrant({ room: `pvp-${room.replace(/[^a-zA-Z0-9:_-]/g, "_")}`, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true });
  return Response.json({ token: await at.toJwt(), url: LIVEKIT_URL }, { headers: { "Cache-Control": "no-store" } });
}
