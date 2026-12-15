import { NextResponse, type NextRequest } from "next/server";
import { currentAdmin } from "@/lib/auth";
import * as chat from "@/lib/chat";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };

function fail(e: unknown) {
  if (e instanceof chat.ChatError) return NextResponse.json({ error: e.code }, { status: e.status, headers: noStore });
  console.error("team room", e);
  return NextResponse.json({ error: "server" }, { status: 500, headers: noStore });
}

/** Reads: sync (poll), page, thread, pinned, search, members. */
export async function GET(req: NextRequest) {
  const u = await currentAdmin();
  if (!u) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const p = req.nextUrl.searchParams;
  const op = p.get("op");
  const channel = p.get("channel") || "";
  try {
    const t = await chat.team();
    switch (op) {
      case "sync": {
        const now = new Date().toISOString();
        const since = p.get("since");
        const [channels, presence, changes] = await Promise.all([
          chat.overview(u, t),
          chat.heartbeat(u, channel || undefined),
          channel && since ? chat.changes(u, t, channel, since, p.get("thread") || undefined) : Promise.resolve(null),
        ]);
        return NextResponse.json({ now, channels, ...presence, changes }, { headers: noStore });
      }
      case "page":
        return NextResponse.json({ now: new Date().toISOString(), ...(await chat.page(u, t, channel, p.get("before") || undefined)) }, { headers: noStore });
      case "thread":
        return NextResponse.json({ messages: await chat.thread(u, t, p.get("id") || "") }, { headers: noStore });
      case "pinned":
        return NextResponse.json({ messages: await chat.pinned(u, t, channel) }, { headers: noStore });
      case "search":
        return NextResponse.json({ messages: await chat.search(u, t, p.get("q") || "", channel || undefined) }, { headers: noStore });
      case "members":
        return NextResponse.json({ members: await chat.members(u, t, channel) }, { headers: noStore });
      default:
        return NextResponse.json({ error: "bad_op" }, { status: 400 });
    }
  } catch (e) {
    return fail(e);
  }
}

const hits = new Map<string, number[]>();
function tooFast(id: string) {
  const t = Date.now();
  const recent = (hits.get(id) || []).filter((x) => t - x < 60_000);
  recent.push(t);
  hits.set(id, recent);
  return recent.length > 40;
}

type Body = {
  action?: string; channel?: string; id?: string; body?: string; parent?: string | null; files?: string[];
  emoji?: string; name?: string; description?: string; topic?: string; isPrivate?: boolean; members?: string[];
  user?: string; value?: boolean;
};

/** Writes. */
export async function POST(req: NextRequest) {
  const u = await currentAdmin();
  if (!u) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const b = ((await req.json().catch(() => null)) || {}) as Body;
  const ch = String(b.channel || "");
  const id = String(b.id || "");
  try {
    const t = await chat.team();
    switch (b.action) {
      case "post":
        if (tooFast(u.id)) return NextResponse.json({ error: "slow_down" }, { status: 429 });
        return NextResponse.json({ id: await chat.post(u, t, { channel: ch, body: String(b.body || ""), parent: b.parent, files: Array.isArray(b.files) ? b.files.map(String) : [] }) });
      case "edit": await chat.edit(u, t, id, String(b.body || "")); break;
      case "delete": await chat.remove(u, t, id); break;
      case "pin": await chat.togglePin(u, t, id); break;
      case "react": await chat.toggleReaction(u, t, id, String(b.emoji || "")); break;
      case "read": await chat.markRead(u, t, ch); break;
      case "typing": await chat.setTyping(u, t, ch || null); break;
      case "mute": await chat.setMuted(u, t, ch, !!b.value); break;
      case "create":
        return NextResponse.json({ id: await chat.createChannel(u, t, { name: String(b.name || ""), description: b.description, isPrivate: !!b.isPrivate, members: Array.isArray(b.members) ? b.members.map(String) : [] }) });
      case "update": await chat.updateChannel(u, t, ch, { name: b.name, description: b.description, topic: b.topic }); break;
      case "archive": await chat.setArchived(u, t, ch, !!b.value); break;
      case "join": await chat.join(u, t, ch); break;
      case "leave": await chat.leave(u, ch); break;
      case "add": await chat.addMembers(u, t, ch, Array.isArray(b.members) ? b.members.map(String) : []); break;
      case "remove": await chat.removeMember(u, t, ch, String(b.user || "")); break;
      case "dm": return NextResponse.json({ id: await chat.openDm(u, t, String(b.user || "")) });
      default: return NextResponse.json({ error: "bad_action" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
