import crypto from "node:crypto";
import type { Sql } from "postgres";
import { read, sqlClient, type AdminUser } from "./db";
import { roleLabels } from "./auth";
import { roomsFor, type Room } from "./rooms";

/* ------------------------------------------------------------------ */
/* Types shared with the browser (kept in plain JSON shapes)           */
/* ------------------------------------------------------------------ */
export type Attachment = { id: string; name: string; size: number; type: string };
export type Reaction = { emoji: string; count: number; users: string[] };
export type ChannelKind = "committee" | "channel" | "dm";
export type ChannelView = {
  id: string; kind: ChannelKind; name: string; hint: string; group: string;
  description: string | null; topic: string | null; isPrivate: boolean; archived: boolean;
  createdBy: string | null; lastMessageAt: string | null;
  isMember: boolean; myRole: "owner" | "member" | null; muted: boolean; lastReadAt: string | null;
  memberCount: number; unread: number; mentions: number; dmUserId: string | null; canManage: boolean;
};
export type Msg = {
  id: string; channelId: string; userId: string | null; parentId: string | null; body: string;
  attachments: Attachment[]; mentions: string[]; replyCount: number; lastReplyAt: string | null;
  editedAt: string | null; deletedAt: string | null; pinnedAt: string | null; pinnedBy: string | null;
  createdAt: string; updatedAt: string; reactions: Reaction[]; replyUsers: string[];
};
export type Staff = { id: string; name: string; role: string };

export class ChatError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES = 10;
const PAGE = 50;

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */
async function db(): Promise<Sql> {
  const c = sqlClient();
  if (!c) throw new ChatError("needs_database", 503);
  return c;
}
const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null);
const isChatAdmin = (u: AdminUser) => u.role === "founder";

export async function team(): Promise<AdminUser[]> {
  return read((d) => d.admins.filter((a) => a.active));
}
export function staffOf(t: AdminUser[]): Staff[] {
  return t.map((a) => ({ id: a.id, name: a.name, role: roleLabels[a.role] })).sort((a, b) => a.name.localeCompare(b.name));
}

type ChanRow = {
  id: string; kind: ChannelKind; name: string | null; description: string | null; topic: string | null;
  is_private: boolean; created_by: string | null; archived_at: Date | null; last_message_at: Date | null;
};

async function channelRow(s: Sql, id: string): Promise<ChanRow> {
  const [c] = await s<ChanRow[]>`select * from pvp.chat_channels where id = ${id}`;
  if (!c) throw new ChatError("not_found", 404);
  return c;
}
async function memberRole(s: Sql, channel: string, user: string) {
  const [m] = await s<{ role: "owner" | "member" }[]>`select role from pvp.chat_members where channel_id = ${channel} and user_id = ${user}`;
  return m?.role ?? null;
}

/** Can this person read and write in the channel? */
async function access(s: Sql, u: AdminUser, t: AdminUser[], id: string) {
  if (!roomsFor(u, t).some((r) => r.id === id)) {
    const c = await channelRow(s, id);
    if (c.kind === "committee") throw new ChatError("forbidden", 403);
    const role = await memberRole(s, id, u.id);
    if (!role && (c.kind === "dm" || c.is_private)) throw new ChatError("forbidden", 403);
    return { c, role };
  }
  await ensureCommittee(s, u, t);
  return { c: await channelRow(s, id), role: await memberRole(s, id, u.id) };
}

async function ensureCommittee(s: Sql, u: AdminUser, t: AdminUser[]) {
  const rooms = roomsFor(u, t);
  for (const r of rooms) {
    await s`insert into pvp.chat_channels (id, kind, name) values (${r.id}, 'committee', ${r.name}) on conflict (id) do nothing`;
    await s`insert into pvp.chat_members (channel_id, user_id) values (${r.id}, ${u.id}) on conflict do nothing`;
  }
  return rooms;
}

function canManage(u: AdminUser, c: { kind: ChannelKind; created_by: string | null }, role: string | null) {
  return c.kind === "channel" && (isChatAdmin(u) || role === "owner");
}

/** Turn '<@id>' tokens into a list of real team member ids. */
function mentionIds(body: string, t: AdminUser[]) {
  const ids = new Set(t.map((a) => a.id));
  return [...new Set([...body.matchAll(/<@([0-9a-f-]{36})>/g)].map((m) => m[1]))].filter((id) => ids.has(id));
}

/* ------------------------------------------------------------------ */
/* Channels                                                           */
/* ------------------------------------------------------------------ */
type OverviewRow = ChanRow & {
  is_member: boolean; role: "owner" | "member" | null; muted: boolean | null; last_read_at: Date | null;
  member_count: number; unread: number; mentions: number; dm_user: string | null;
};

export async function overview(u: AdminUser, t: AdminUser[]): Promise<ChannelView[]> {
  const s = await db();
  const rooms = await ensureCommittee(s, u, t);
  const byRoom = new Map<string, Room>(rooms.map((r) => [r.id, r]));
  const names = new Map(t.map((a) => [a.id, a.name]));
  const rows = await s<OverviewRow[]>`
    select c.*, (m.user_id is not null) as is_member, m.role, m.muted, m.last_read_at,
      (select count(*)::int from pvp.chat_members x where x.channel_id = c.id) as member_count,
      case when m.user_id is null then 0 else (
        select count(*)::int from pvp.chat_messages x where x.channel_id = c.id and x.parent_id is null and x.deleted_at is null
          and x.user_id is distinct from ${u.id} and x.created_at > m.last_read_at) end as unread,
      case when m.user_id is null then 0 else (
        select count(*)::int from pvp.chat_messages x where x.channel_id = c.id and x.deleted_at is null
          and x.user_id is distinct from ${u.id} and x.created_at > m.last_read_at
          and (${u.id} = any(x.mentions) or c.kind = 'dm')) end as mentions,
      case when c.kind = 'dm' then coalesce((select x.user_id from pvp.chat_members x where x.channel_id = c.id and x.user_id <> ${u.id} limit 1), ${u.id}) end as dm_user
    from pvp.chat_channels c
    left join pvp.chat_members m on m.channel_id = c.id and m.user_id = ${u.id}
    where (c.kind = 'channel' and (not c.is_private or m.user_id is not null))
       or (c.kind = 'dm' and m.user_id is not null)
       or (c.kind = 'committee' and c.id = any(${rooms.map((r) => r.id)}))`;
  const out = rows.map((r): ChannelView => {
    const room = byRoom.get(r.id);
    const dmName = r.dm_user ? (names.get(r.dm_user) ?? "Former team member") + (r.dm_user === u.id ? " (you)" : "") : "";
    return {
      id: r.id, kind: r.kind,
      name: r.kind === "committee" ? room?.name ?? r.name ?? r.id : r.kind === "dm" ? dmName : r.name ?? "",
      hint: r.kind === "committee" ? room?.hint ?? "" : r.kind === "dm" ? "Direct message" : r.description ?? "",
      group: r.kind === "committee" ? room?.group ?? "Team" : r.kind === "dm" ? "Direct messages" : "Channels",
      description: r.description, topic: r.topic, isPrivate: r.is_private, archived: !!r.archived_at,
      createdBy: r.created_by, lastMessageAt: iso(r.last_message_at),
      isMember: r.is_member, myRole: r.role, muted: !!r.muted, lastReadAt: iso(r.last_read_at),
      memberCount: r.member_count, unread: r.unread, mentions: r.mentions, dmUserId: r.dm_user,
      canManage: canManage(u, r, r.role),
    };
  });
  const order = (c: ChannelView) => (c.kind === "committee" ? rooms.findIndex((r) => r.id === c.id) : 1000);
  return out.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

/** Sidebar badge: unread messages in rooms you have not muted, plus mentions everywhere. */
export async function unreadTotal(u: AdminUser): Promise<number> {
  const c = sqlClient();
  if (!c) return 0;
  try {
    const s = await c;
    const [r] = await s<{ n: number }[]>`
      select coalesce(sum(case when m.muted then men else greatest(unr, men) end), 0)::int as n from (
        select m.muted,
          (select count(*) from pvp.chat_messages x where x.channel_id = m.channel_id and x.parent_id is null and x.deleted_at is null
             and x.user_id is distinct from ${u.id} and x.created_at > m.last_read_at) as unr,
          (select count(*) from pvp.chat_messages x join pvp.chat_channels c on c.id = x.channel_id where x.channel_id = m.channel_id and x.deleted_at is null
             and x.user_id is distinct from ${u.id} and x.created_at > m.last_read_at and (${u.id} = any(x.mentions) or c.kind = 'dm')) as men
        from pvp.chat_members m where m.user_id = ${u.id}) m`;
    return r?.n ?? 0;
  } catch {
    return 0;
  }
}

const slug = (s: string) => s.trim().toLowerCase().replace(/[\s.]+/g, "-").replace(/[^a-z0-9_-]/g, "").replace(/-+/g, "-").slice(0, 40);

export async function createChannel(u: AdminUser, t: AdminUser[], p: { name: string; description?: string; isPrivate?: boolean; members?: string[] }) {
  const s = await db();
  const name = slug(p.name || "");
  if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(name)) throw new ChatError("bad_name");
  const [dupe] = await s`select 1 from pvp.chat_channels where kind = 'channel' and lower(name) = ${name}`;
  if (dupe) throw new ChatError("name_taken", 409);
  const id = `c:${crypto.randomUUID()}`;
  const valid = new Set(t.map((a) => a.id));
  await s.begin(async (q) => {
    await q`insert into pvp.chat_channels (id, kind, name, description, is_private, created_by)
            values (${id}, 'channel', ${name}, ${(p.description || "").trim().slice(0, 250) || null}, ${!!p.isPrivate}, ${u.id})`;
    await q`insert into pvp.chat_members (channel_id, user_id, role) values (${id}, ${u.id}, 'owner')`;
    for (const m of new Set(p.members || [])) if (valid.has(m) && m !== u.id) await q`insert into pvp.chat_members (channel_id, user_id) values (${id}, ${m}) on conflict do nothing`;
  });
  return id;
}

export async function updateChannel(u: AdminUser, t: AdminUser[], id: string, p: { name?: string; description?: string; topic?: string }) {
  const s = await db();
  const { c, role } = await access(s, u, t, id);
  if (p.topic !== undefined && (role || c.kind !== "channel")) {
    await s`update pvp.chat_channels set topic = ${p.topic.trim().slice(0, 250) || null} where id = ${id}`;
  }
  if (p.name !== undefined || p.description !== undefined) {
    if (!canManage(u, c, role)) throw new ChatError("forbidden", 403);
    const name = p.name !== undefined ? slug(p.name) : c.name!;
    if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(name)) throw new ChatError("bad_name");
    const [dupe] = await s`select 1 from pvp.chat_channels where kind = 'channel' and lower(name) = ${name} and id <> ${id}`;
    if (dupe) throw new ChatError("name_taken", 409);
    await s`update pvp.chat_channels set name = ${name}, description = ${p.description !== undefined ? p.description.trim().slice(0, 250) || null : c.description} where id = ${id}`;
  }
}

export async function setArchived(u: AdminUser, t: AdminUser[], id: string, archived: boolean) {
  const s = await db();
  const { c, role } = await access(s, u, t, id);
  if (!canManage(u, c, role)) throw new ChatError("forbidden", 403);
  await s`update pvp.chat_channels set archived_at = ${archived ? new Date() : null} where id = ${id}`;
}

export async function join(u: AdminUser, t: AdminUser[], id: string) {
  const s = await db();
  const { c } = await access(s, u, t, id);
  if (c.kind !== "channel" || c.archived_at) throw new ChatError("forbidden", 403);
  await s`insert into pvp.chat_members (channel_id, user_id) values (${id}, ${u.id}) on conflict do nothing`;
}

export async function leave(u: AdminUser, id: string) {
  const s = await db();
  const c = await channelRow(s, id);
  if (c.kind !== "channel") throw new ChatError("forbidden", 403);
  await s`delete from pvp.chat_members where channel_id = ${id} and user_id = ${u.id}`;
}

export async function addMembers(u: AdminUser, t: AdminUser[], id: string, users: string[]) {
  const s = await db();
  const { c, role } = await access(s, u, t, id);
  if (c.kind !== "channel" || !role && !isChatAdmin(u)) throw new ChatError("forbidden", 403);
  const valid = new Set(t.map((a) => a.id));
  for (const m of new Set(users)) if (valid.has(m)) await s`insert into pvp.chat_members (channel_id, user_id) values (${id}, ${m}) on conflict do nothing`;
}

export async function removeMember(u: AdminUser, t: AdminUser[], id: string, user: string) {
  const s = await db();
  const { c, role } = await access(s, u, t, id);
  if (!canManage(u, c, role)) throw new ChatError("forbidden", 403);
  await s`delete from pvp.chat_members where channel_id = ${id} and user_id = ${user}`;
}

export async function members(u: AdminUser, t: AdminUser[], id: string) {
  const s = await db();
  await access(s, u, t, id);
  const rows = await s<{ user_id: string; role: string }[]>`select user_id, role from pvp.chat_members where channel_id = ${id} order by role desc, joined_at`;
  const live = new Set(t.map((a) => a.id));
  return rows.filter((r) => live.has(r.user_id)).map((r) => ({ userId: r.user_id, role: r.role }));
}

export async function setMuted(u: AdminUser, t: AdminUser[], id: string, muted: boolean) {
  const s = await db();
  await access(s, u, t, id);
  await s`update pvp.chat_members set muted = ${muted} where channel_id = ${id} and user_id = ${u.id}`;
}

export async function markRead(u: AdminUser, t: AdminUser[], id: string) {
  const s = await db();
  await access(s, u, t, id);
  await s`update pvp.chat_members set last_read_at = now() where channel_id = ${id} and user_id = ${u.id}`;
}

export async function openDm(u: AdminUser, t: AdminUser[], other: string) {
  if (!t.some((a) => a.id === other)) throw new ChatError("not_found", 404);
  const s = await db();
  const id = `dm:${[u.id, other].sort().join(":")}`;
  await s`insert into pvp.chat_channels (id, kind, is_private) values (${id}, 'dm', true) on conflict (id) do nothing`;
  await s`insert into pvp.chat_members (channel_id, user_id) values (${id}, ${u.id}), (${id}, ${other}) on conflict do nothing`;
  return id;
}

/* ------------------------------------------------------------------ */
/* Messages                                                           */
/* ------------------------------------------------------------------ */
type MsgRow = {
  id: string; channel_id: string; user_id: string | null; parent_id: string | null; body: string;
  attachments: Attachment[]; mentions: string[]; reply_count: number; last_reply_at: Date | null;
  edited_at: Date | null; deleted_at: Date | null; pinned_at: Date | null; pinned_by: string | null;
  created_at: Date; updated_at: Date; reactions: Reaction[]; reply_users: string[];
};
const toMsg = (r: MsgRow): Msg => ({
  id: String(r.id), channelId: r.channel_id, userId: r.user_id, parentId: r.parent_id ? String(r.parent_id) : null,
  body: r.deleted_at ? "" : r.body, attachments: r.deleted_at ? [] : r.attachments, mentions: r.mentions,
  replyCount: r.reply_count, lastReplyAt: iso(r.last_reply_at), editedAt: iso(r.edited_at), deletedAt: iso(r.deleted_at),
  pinnedAt: iso(r.pinned_at), pinnedBy: r.pinned_by, createdAt: iso(r.created_at)!, updatedAt: iso(r.updated_at)!,
  reactions: r.reactions, replyUsers: r.reply_users,
});

async function select(s: Sql, where: ReturnType<Sql>, order: ReturnType<Sql>, limit = 1000) {
  const rows = await s<MsgRow[]>`
    select t.*,
      coalesce((select json_agg(json_build_object('emoji', r.emoji, 'count', r.cnt, 'users', r.users) order by r.first_at)
                from (select x.emoji, count(*)::int as cnt, array_agg(x.user_id order by x.created_at) as users, min(x.created_at) as first_at
                      from pvp.chat_reactions x where x.message_id = t.id group by x.emoji) r), '[]'::json) as reactions,
      case when t.reply_count > 0 then array(
        select u.user_id from (select y.user_id, max(y.id) as at from pvp.chat_messages y
                               where y.parent_id = t.id and y.deleted_at is null and y.user_id is not null group by y.user_id order by 2 desc limit 3) u)
      else '{}'::text[] end as reply_users
    from pvp.chat_messages t where ${where} order by ${order} limit ${limit}`;
  return rows.map(toMsg);
}

export async function page(u: AdminUser, t: AdminUser[], channel: string, before?: string) {
  const s = await db();
  await access(s, u, t, channel);
  const b = before && /^\d+$/.test(before) ? before : null;
  const rows = await select(s,
    s`t.channel_id = ${channel} and t.parent_id is null and (t.deleted_at is null or t.reply_count > 0) ${b ? s`and t.id < ${b}` : s``}`,
    s`t.id desc`, PAGE + 1);
  return { messages: rows.slice(0, PAGE).reverse(), hasOlder: rows.length > PAGE };
}

export async function thread(u: AdminUser, t: AdminUser[], parent: string) {
  if (!/^\d+$/.test(parent)) throw new ChatError("not_found", 404);
  const s = await db();
  const [p] = await s<{ channel_id: string }[]>`select channel_id from pvp.chat_messages where id = ${parent}`;
  if (!p) throw new ChatError("not_found", 404);
  await access(s, u, t, p.channel_id);
  return select(s, s`(t.id = ${parent} or t.parent_id = ${parent}) and (t.deleted_at is null or t.id = ${parent})`, s`t.id asc`);
}

export async function pinned(u: AdminUser, t: AdminUser[], channel: string) {
  const s = await db();
  await access(s, u, t, channel);
  return select(s, s`t.channel_id = ${channel} and t.pinned_at is not null and t.deleted_at is null`, s`t.pinned_at desc`, 100);
}

export async function search(u: AdminUser, t: AdminUser[], q: string, channel?: string) {
  const term = q.trim();
  if (term.length < 2) return [];
  const s = await db();
  const ids = channel ? [channel] : (await overview(u, t)).map((c) => c.id);
  if (channel) await access(s, u, t, channel);
  const like = `%${term.replace(/[\\%_]/g, (m) => "\\" + m)}%`;
  return select(s, s`t.channel_id = any(${ids}) and t.deleted_at is null and (t.body ilike ${like} or t.attachments::text ilike ${like})`, s`t.id desc`, 40);
}

/** Everything that changed since `since` (new, edited, deleted, reactions, pins, reply counts). */
export async function changes(u: AdminUser, t: AdminUser[], channel: string, since: string, parent?: string) {
  const s = await db();
  await access(s, u, t, channel);
  const from = new Date(new Date(since).getTime() - 5000); // overlap guards against late commits
  const main = await select(s, s`t.channel_id = ${channel} and t.parent_id is null and t.updated_at > ${from}`, s`t.id asc`, 300);
  const replies = parent && /^\d+$/.test(parent)
    ? await select(s, s`t.channel_id = ${channel} and (t.parent_id = ${parent} or t.id = ${parent}) and t.updated_at > ${from}`, s`t.id asc`, 300)
    : [];
  return { main, replies };
}

export async function post(u: AdminUser, t: AdminUser[], p: { channel: string; body: string; parent?: string | null; files?: string[] }) {
  const s = await db();
  const { c, role } = await access(s, u, t, p.channel);
  if (c.archived_at) throw new ChatError("archived", 409);
  if (c.kind === "channel" && !role) await s`insert into pvp.chat_members (channel_id, user_id) values (${c.id}, ${u.id}) on conflict do nothing`;
  const body = String(p.body || "").trim().slice(0, 4000);
  const fileIds = [...new Set(p.files || [])].slice(0, MAX_FILES);
  const files = fileIds.length
    ? await s<Attachment[]>`select id, name, size, type from pvp.chat_files where id = any(${fileIds}) and channel_id = ${c.id} and user_id = ${u.id}`
    : [];
  if (!body && !files.length) throw new ChatError("empty");
  const parent = p.parent && /^\d+$/.test(p.parent) ? p.parent : null;
  return s.begin(async (q) => {
    if (parent) {
      const [pp] = await q`select 1 from pvp.chat_messages where id = ${parent} and channel_id = ${c.id} and parent_id is null`;
      if (!pp) throw new ChatError("not_found", 404);
    }
    const [row] = await q<{ id: string }[]>`
      insert into pvp.chat_messages (channel_id, user_id, parent_id, body, attachments, mentions)
      values (${c.id}, ${u.id}, ${parent}, ${body}, ${q.json(files)}, ${mentionIds(body, t)}) returning id`;
    if (parent) await q`update pvp.chat_messages set reply_count = reply_count + 1, last_reply_at = now(), updated_at = now() where id = ${parent}`;
    await q`update pvp.chat_channels set last_message_at = now() where id = ${c.id}`;
    await q`update pvp.chat_members set last_read_at = now() where channel_id = ${c.id} and user_id = ${u.id}`;
    await q`update pvp.chat_presence set typing_channel = null where user_id = ${u.id}`;
    return String(row.id);
  });
}

async function own(s: Sql, u: AdminUser, t: AdminUser[], id: string) {
  if (!/^\d+$/.test(id)) throw new ChatError("not_found", 404);
  const [m] = await s<{ channel_id: string; user_id: string | null; parent_id: string | null; deleted_at: Date | null }[]>`
    select channel_id, user_id, parent_id, deleted_at from pvp.chat_messages where id = ${id}`;
  if (!m || m.deleted_at) throw new ChatError("not_found", 404);
  await access(s, u, t, m.channel_id);
  return m;
}

export async function edit(u: AdminUser, t: AdminUser[], id: string, body: string) {
  const s = await db();
  const m = await own(s, u, t, id);
  if (m.user_id !== u.id) throw new ChatError("forbidden", 403);
  const text = String(body || "").trim().slice(0, 4000);
  if (!text) throw new ChatError("empty");
  await s`update pvp.chat_messages set body = ${text}, mentions = ${mentionIds(text, t)}, edited_at = now(), updated_at = now() where id = ${id}`;
}

export async function remove(u: AdminUser, t: AdminUser[], id: string) {
  const s = await db();
  const m = await own(s, u, t, id);
  if (m.user_id !== u.id && !isChatAdmin(u)) throw new ChatError("forbidden", 403);
  await s.begin(async (q) => {
    const [row] = await q<{ attachments: Attachment[] }[]>`select attachments from pvp.chat_messages where id = ${id}`;
    const fileIds = (row?.attachments || []).map((a) => a.id);
    if (fileIds.length) await q`delete from pvp.chat_files where id = any(${fileIds})`;
    await q`update pvp.chat_messages set deleted_at = now(), body = '', attachments = '[]'::jsonb, pinned_at = null, updated_at = now() where id = ${id}`;
    await q`delete from pvp.chat_reactions where message_id = ${id}`;
    if (m.parent_id) await q`update pvp.chat_messages set reply_count = greatest(reply_count - 1, 0), updated_at = now() where id = ${m.parent_id}`;
  });
}

export async function togglePin(u: AdminUser, t: AdminUser[], id: string) {
  const s = await db();
  await own(s, u, t, id);
  await s`update pvp.chat_messages set pinned_at = case when pinned_at is null then now() end,
          pinned_by = case when pinned_at is null then ${u.id} end, updated_at = now() where id = ${id}`;
}

export async function toggleReaction(u: AdminUser, t: AdminUser[], id: string, emoji: string) {
  const e = String(emoji || "").trim();
  if (!e || e.length > 16) throw new ChatError("bad_emoji");
  const s = await db();
  await own(s, u, t, id);
  const del = await s`delete from pvp.chat_reactions where message_id = ${id} and user_id = ${u.id} and emoji = ${e}`;
  if (!del.count) await s`insert into pvp.chat_reactions (message_id, user_id, emoji) values (${id}, ${u.id}, ${e}) on conflict do nothing`;
  await s`update pvp.chat_messages set updated_at = now() where id = ${id}`;
}

/* ------------------------------------------------------------------ */
/* Presence and typing                                                */
/* ------------------------------------------------------------------ */
export async function heartbeat(u: AdminUser, channel?: string) {
  const s = await db();
  await s`insert into pvp.chat_presence (user_id, last_seen) values (${u.id}, now())
          on conflict (user_id) do update set last_seen = now()`;
  const online = await s<{ user_id: string }[]>`select user_id from pvp.chat_presence where last_seen > now() - interval '60 seconds'`;
  const typing = channel
    ? await s<{ user_id: string }[]>`select user_id from pvp.chat_presence where typing_channel = ${channel} and typing_at > now() - interval '6 seconds' and user_id <> ${u.id}`
    : [];
  return { online: online.map((r) => r.user_id), typing: typing.map((r) => r.user_id) };
}

export async function setTyping(u: AdminUser, t: AdminUser[], channel: string | null) {
  const s = await db();
  if (channel) await access(s, u, t, channel);
  await s`insert into pvp.chat_presence (user_id, last_seen, typing_channel, typing_at) values (${u.id}, now(), ${channel}, now())
          on conflict (user_id) do update set last_seen = now(), typing_channel = ${channel}, typing_at = now()`;
}

/* ------------------------------------------------------------------ */
/* Files                                                              */
/* ------------------------------------------------------------------ */
export async function saveFile(u: AdminUser, t: AdminUser[], channel: string, file: File): Promise<Attachment> {
  if (file.size > MAX_FILE_BYTES) throw new ChatError("too_big", 413);
  if (!file.size) throw new ChatError("empty");
  const s = await db();
  const { c } = await access(s, u, t, channel);
  if (c.archived_at) throw new ChatError("archived", 409);
  const id = crypto.randomUUID();
  // eslint-disable-next-line no-control-regex -- strip control characters from file names
  const name = (file.name || "file").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 120);
  const type = (file.type || "application/octet-stream").slice(0, 100);
  const data = Buffer.from(await file.arrayBuffer());
  await s`insert into pvp.chat_files (id, channel_id, user_id, name, type, size, data) values (${id}, ${channel}, ${u.id}, ${name}, ${type}, ${data.length}, ${data})`;
  return { id, name, size: data.length, type };
}

export async function loadFile(u: AdminUser, t: AdminUser[], id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new ChatError("not_found", 404);
  const s = await db();
  const [f] = await s<{ channel_id: string; name: string; type: string; data: Buffer }[]>`select channel_id, name, type, data from pvp.chat_files where id = ${id}`;
  if (!f) throw new ChatError("not_found", 404);
  await access(s, u, t, f.channel_id);
  return f;
}

/** Calls: anyone who can read a channel may join its call. */
export async function canUseChannel(u: AdminUser, t: AdminUser[], id: string) {
  try {
    const s = await db();
    await access(s, u, t, id);
    return true;
  } catch {
    return false;
  }
}
