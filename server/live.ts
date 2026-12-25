import { randomUUID } from "node:crypto";
import { AccessToken, EgressClient, EgressStatus, EncodingOptions, StreamOutput, StreamProtocol, VideoCodec, AudioCodec } from "livekit-server-sdk";
import { can, currentAdmin } from "./auth";
import { audit, tx, type AdminUser } from "./db";

/*
 * Going live from Live Manager. The browser joins its own LiveKit room and sends the finished picture and sound there;
 * LiveKit sends them on to the addresses given here. Stream keys are passed to LiveKit and never stored or logged.
 */

export interface LiveStatus {
  state: "starting" | "live" | "ended" | "failed";
  /** In the order the places were given. */
  targets: { state: "waiting" | "live" | "ended" | "failed" }[];
}

/** livekit.StreamInfo.Status, which the SDK does not export by name. */
const DONE = 1;
const FAILED = 2;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error: string, status: number) => json({ error }, status);

export function liveReady() {
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
  return LIVEKIT_URL && LIVEKIT_API_KEY && LIVEKIT_API_SECRET ? { url: LIVEKIT_URL, key: LIVEKIT_API_KEY, secret: LIVEKIT_API_SECRET } : null;
}
type Keys = NonNullable<ReturnType<typeof liveReady>>;
const egress = (k: Keys) => new EgressClient(k.url.replace(/^ws/, "http"), k.key, k.secret);
const roomsOf = (u: AdminUser) => `pvp-live-${u.id}-`;

async function open(): Promise<{ u: AdminUser; k: Keys } | Response> {
  const u = await currentAdmin();
  if (!u) return fail("signed_out", 401);
  if (!can.goLive(u)) return fail("forbidden", 403);
  const k = liveReady();
  return k ? { u, k } : fail("not_configured", 503);
}

/** GET /api/admin/live/token: lets the browser send into a new room of its own. */
export async function token() {
  const o = await open();
  if (o instanceof Response) return o;
  const room = roomsOf(o.u) + randomUUID();
  const at = new AccessToken(o.k.key, o.k.secret, { identity: o.u.id, name: o.u.name, ttl: "10m" });
  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: false, canPublishData: false });
  return json({ token: await at.toJwt(), url: o.k.url, room });
}

interface Target { name: string; server: string; key: string }
/** The full address for each place, or null when one is not a streaming address. */
function addresses(list: unknown): { name: string; host: string; url: string }[] | null {
  if (!Array.isArray(list) || !list.length || list.length > 5) return null;
  const out = (list as Partial<Target>[]).map((t) => {
    const [server, key] = [String(t?.server ?? "").trim(), String(t?.key ?? "").trim()];
    if (!/^rtmps?:\/\/[^\s/]+\/\S+$/i.test(server) || !/^\S{4,500}$/.test(key) || !URL.canParse(server)) return null;
    return { name: String(t?.name ?? "").slice(0, 40), host: new URL(server).hostname, url: `${server.replace(/\/+$/, "")}/${key}` };
  });
  return out.every((x) => x !== null) ? out : null;
}

/** POST /api/admin/live/start { room, targets } */
export async function start(req: Request) {
  const o = await open();
  if (o instanceof Response) return o;
  const body = (await req.json().catch(() => null)) as { room?: unknown; targets?: unknown } | null;
  const room = String(body?.room ?? "");
  const to = addresses(body?.targets);
  if (!room.startsWith(roomsOf(o.u)) || !to) return fail("targets", 400);
  let id: string;
  try {
    const info = await egress(o.k).startParticipantEgress(
      room,
      o.u.id,
      { stream: new StreamOutput({ protocol: StreamProtocol.RTMP, urls: to.map((t) => t.url) }) },
      // Facebook wants a full picture every 2 seconds.
      { encodingOptions: new EncodingOptions({ width: 1280, height: 720, framerate: 30, videoCodec: VideoCodec.H264_MAIN, videoBitrate: 3000, keyFrameInterval: 2, audioCodec: AudioCodec.AAC, audioBitrate: 128, audioFrequency: 48000 }) },
    );
    id = info.egressId;
  } catch (e) {
    const { code, message } = e as { code?: string; message?: string };
    console.error("live.start", code); // not the message: it can hold the stream key
    if (code === "resource_exhausted") return fail(/concurrent/i.test(message ?? "") ? "busy" : "quota", 429);
    return fail(code === "invalid_argument" ? "targets" : "server", code === "invalid_argument" ? 400 : 502);
  }
  await tx((db) => audit(db, { actor: o.u.email, action: "live.start", detail: to.map((t) => `${t.name} (${t.host})`).join(", ") }));
  return json({ id });
}

const find = async (o: { u: AdminUser; k: Keys }, id: string) => {
  const [info] = id ? await egress(o.k).listEgress({ egressId: id }).catch((e: { code?: string }) => (e.code === "not_found" ? [] : Promise.reject(e))) : [];
  return info?.roomName.startsWith(roomsOf(o.u)) ? info : null;
};

/** GET /api/admin/live/status?id= */
export async function status(req: Request) {
  const o = await open();
  if (o instanceof Response) return o;
  const info = await find(o, new URL(req.url).searchParams.get("id") ?? "");
  if (!info) return fail("not_found", 404);
  const S = EgressStatus;
  const state: LiveStatus["state"] =
    info.status === S.EGRESS_STARTING ? "starting"
    : info.status === S.EGRESS_ACTIVE ? "live"
    : info.status === S.EGRESS_FAILED || info.status === S.EGRESS_ABORTED ? "failed"
    : "ended";
  const targets = info.streamResults.map((r) => ({
    state: r.status === FAILED ? ("failed" as const) : r.status === DONE ? ("ended" as const) : state === "live" ? ("live" as const) : ("waiting" as const),
  }));
  return json({ state, targets } satisfies LiveStatus);
}

/** POST /api/admin/live/stop { id } */
export async function stop(req: Request) {
  const o = await open();
  if (o instanceof Response) return o;
  const { id } = ((await req.json().catch(() => null)) ?? {}) as { id?: unknown };
  const info = await find(o, String(id ?? ""));
  if (!info) return fail("not_found", 404);
  if (info.status <= EgressStatus.EGRESS_ACTIVE) await egress(o.k).stopEgress(info.egressId);
  await tx((db) => audit(db, { actor: o.u.email, action: "live.stop" }));
  return json({ ok: true });
}
