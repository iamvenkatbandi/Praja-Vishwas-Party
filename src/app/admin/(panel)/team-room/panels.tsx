"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ChannelView, Msg, Staff } from "@/lib/chat";
import Avatar from "./Avatar";
import MessageBody from "./MessageBody";
import MessageItem, { type ItemActions } from "./MessageItem";
import Composer from "./Composer";
import { get } from "./api";
import { dayLabel, nameOf, timeLabel } from "./format";

function Shell({ title, sub, onClose, children }: { title: ReactNode; sub?: string; onClose: () => void; children: ReactNode }) {
  return (
    <aside data-panel className="fixed inset-0 z-40 flex flex-col bg-white lg:static lg:z-auto lg:w-[400px] lg:shrink-0 lg:border-l lg:border-line">
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
          {sub && <p className="truncate text-[13px] text-muted">{sub}</p>}
        </div>
        <button onClick={onClose} className="rounded-lg px-2 py-1 text-muted hover:bg-paper" aria-label="Close panel">✕</button>
      </header>
      {children}
    </aside>
  );
}

export function ThreadPanel({
  channel, msgs, me, byId, staff, online, canModerate, editing, setEditing, actions, onClose, onSend, onTyping,
}: {
  channel: ChannelView; msgs: Msg[]; me: string; byId: Map<string, Staff>; staff: Staff[]; online: Set<string>; canModerate: boolean;
  editing: string | null; setEditing: (id: string | null) => void; actions: ItemActions; onClose: () => void;
  onSend: (text: string, files: string[]) => Promise<boolean>; onTyping: () => void;
}) {
  const [parent, ...replies] = msgs;
  return (
    <Shell title="Thread" sub={channel.kind === "dm" ? channel.name : `#${channel.name}`} onClose={onClose}>
      <div className="flex-1 overflow-y-auto py-3">
        {!parent ? <p className="p-5 text-muted">Loading…</p> : (
          <>
            <MessageItem m={parent} me={me} byId={byId} online={online} canModerate={canModerate} compact={false} inThread editing={editing === parent.id} setEditing={setEditing} actions={actions} />
            <p className="mx-5 my-3 flex items-center gap-3 text-[12px] text-muted"><span>{replies.length} {replies.length === 1 ? "reply" : "replies"}</span><span className="h-px flex-1 bg-line" /></p>
            {replies.map((m, i) => {
              const prev = replies[i - 1];
              const compact = !!prev && prev.userId === m.userId && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60e3;
              return <MessageItem key={m.id} m={m} me={me} byId={byId} online={online} canModerate={canModerate} compact={compact} inThread editing={editing === m.id} setEditing={setEditing} actions={actions} />;
            })}
          </>
        )}
      </div>
      {parent && (
        <Composer key={`t-${parent.id}`} compact channelId={channel.id} draftKey={`t-${parent.id}`} staff={staff} disabled={channel.archived || !!parent.deletedAt}
          placeholder={channel.archived ? "This channel is archived" : "Reply…"} onSend={onSend} onTyping={onTyping} />
      )}
    </Shell>
  );
}

export function PinsPanel({ channel, version, byId, me, onClose, onJump }: { channel: ChannelView; version: number; byId: Map<string, Staff>; me: string; onClose: () => void; onJump: (m: Msg) => void }) {
  const [list, setList] = useState<Msg[] | null>(null);
  useEffect(() => {
    let live = true;
    get<{ messages: Msg[] }>({ op: "pinned", channel: channel.id }).then((d) => live && setList(d.messages)).catch(() => live && setList([]));
    return () => { live = false; };
  }, [channel.id, version]);
  return (
    <Shell title="Pinned messages" sub={`${list?.length ?? 0} pinned`} onClose={onClose}>
      <ul className="flex-1 space-y-2 overflow-y-auto p-4">
        {list === null && <li className="text-muted">Loading…</li>}
        {list?.length === 0 && <li className="rounded-xl bg-paper p-4 text-sm text-muted">Nothing pinned yet. Use ⋯ on a message and choose “Pin to channel” to keep it here for everyone.</li>}
        {list?.map((m) => (
          <li key={m.id}>
            <button onClick={() => onJump(m)} className="block w-full rounded-xl p-3 text-left ring-1 ring-line hover:ring-teal-600">
              <p className="text-[12px] text-muted"><b className="text-ink">{nameOf(byId, m.userId)}</b> · {dayLabel(m.createdAt)} {timeLabel(m.createdAt)}</p>
              <div className="mt-1 line-clamp-4"><MessageBody body={m.body || (m.attachments.length ? `📎 ${m.attachments.map((a) => a.name).join(", ")}` : "")} byId={byId} me={me} /></div>
            </button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

export function SearchPanel({ channel, channels, byId, me, onClose, onJump }: { channel: ChannelView; channels: ChannelView[]; byId: Map<string, Staff>; me: string; onClose: () => void; onJump: (m: Msg) => void }) {
  const [q, setQ] = useState("");
  const [here, setHere] = useState(false);
  const [res, setRes] = useState<Msg[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      get<{ messages: Msg[] }>({ op: "search", q, channel: here ? channel.id : undefined }).then((d) => live && setRes(d.messages)).catch(() => live && setRes([]));
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [q, here, channel.id]);
  const label = (id: string) => { const c = channels.find((x) => x.id === id); return c ? (c.kind === "dm" ? c.name : c.kind === "channel" ? `#${c.name}` : c.name) : ""; };
  const shown = q.trim().length < 2 ? null : res;
  return (
    <Shell title="Search messages" onClose={onClose}>
      <div className="border-b border-line p-4">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Words, names or file names" aria-label="Search messages" className="w-full rounded-xl bg-paper px-3 py-2.5 ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-teal-600" />
        <label className="mt-2 flex items-center gap-2 text-[13px] text-muted"><input type="checkbox" checked={here} onChange={(e) => setHere(e.target.checked)} className="accent-teal-700" /> Only in {label(channel.id)}</label>
      </div>
      <ul className="flex-1 space-y-2 overflow-y-auto p-4">
        {shown === null && <li className="text-sm text-muted">Type at least 2 letters.</li>}
        {shown?.length === 0 && <li className="text-sm text-muted">No messages found.</li>}
        {shown?.map((m) => (
          <li key={m.id}>
            <button onClick={() => onJump(m)} className="block w-full rounded-xl p-3 text-left ring-1 ring-line hover:ring-teal-600">
              <p className="text-[12px] text-muted"><b className="text-ink">{nameOf(byId, m.userId)}</b> in {label(m.channelId)} · {dayLabel(m.createdAt)}{m.parentId ? " · in a thread" : ""}</p>
              <div className="mt-1 line-clamp-3"><MessageBody body={m.body || `📎 ${m.attachments.map((a) => a.name).join(", ")}`} byId={byId} me={me} /></div>
            </button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

export function DetailsPanel({
  channel, version, byId, me, online, onClose, onEdit, onAdd, onRemove, onMute, onLeave, onArchive, onMembers,
}: {
  channel: ChannelView; version: number; byId: Map<string, Staff>; me: string; online: Set<string>; onClose: () => void;
  onEdit: () => void; onAdd: () => void; onRemove: (user: string) => void; onMute: () => void; onLeave: () => void; onArchive: () => void;
  onMembers: (ids: string[]) => void;
}) {
  const [members, setMembers] = useState<{ userId: string; role: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    get<{ members: { userId: string; role: string }[] }>({ op: "members", channel: channel.id })
      .then((d) => { if (live) { setMembers(d.members); onMembers(d.members.map((m) => m.userId)); } })
      .catch(() => live && setMembers([]));
    return () => { live = false; };
  }, [channel.id, version, onMembers]);
  const isChannel = channel.kind === "channel";
  return (
    <Shell title={<>{channel.kind === "channel" ? (channel.isPrivate ? "🔒 " : "# ") : ""}{channel.name}</>} sub="Details" onClose={onClose}>
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <section className="space-y-3 rounded-xl p-4 ring-1 ring-line">
          {channel.kind !== "dm" && (
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wider text-muted">Topic</p>
              <p className="text-ink">{channel.topic || <span className="text-muted">No topic yet</span>}</p>
            </div>
          )}
          {(channel.description || channel.hint) && channel.kind !== "dm" && (
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wider text-muted">About</p>
              <p className="text-ink">{channel.description || channel.hint}</p>
            </div>
          )}
          {isChannel && channel.createdBy && <p className="text-[13px] text-muted">Created by {nameOf(byId, channel.createdBy)}</p>}
          {channel.kind !== "dm" && (channel.isMember || channel.kind === "committee") && !channel.archived && (
            <button onClick={onEdit} className="text-sm font-semibold text-teal-700 hover:underline">{channel.canManage ? "Edit name, description and topic" : "Edit topic"}</button>
          )}
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-muted">{members?.length ?? channel.memberCount} members</p>
            {isChannel && channel.isMember && !channel.archived && <button onClick={onAdd} className="text-sm font-semibold text-teal-700 hover:underline">Add people</button>}
          </div>
          <ul className="space-y-0.5">
            {members?.map((m) => (
              <li key={m.userId} className="group flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-paper">
                <Avatar id={m.userId} name={nameOf(byId, m.userId)} size={30} online={online.has(m.userId)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{nameOf(byId, m.userId)}{m.userId === me && <span className="font-normal text-muted"> (you)</span>}</span>
                  <span className="block text-[12px] text-muted">{byId.get(m.userId)?.role}{m.role === "owner" ? " · Channel owner" : ""}</span>
                </span>
                {channel.canManage && m.userId !== me && (
                  <button onClick={() => onRemove(m.userId)} className="hidden rounded-lg px-2 py-1 text-[12px] font-semibold text-red-700 hover:bg-red-50 group-hover:block">Remove</button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-1 border-t border-line pt-4 text-sm">
          {channel.isMember && <button onClick={onMute} className="block w-full rounded-lg px-2 py-2 text-left font-semibold text-ink hover:bg-paper">{channel.muted ? "🔔 Unmute" : "🔕 Mute — only mentions will count"}</button>}
          {channel.canManage && <button onClick={onArchive} className="block w-full rounded-lg px-2 py-2 text-left font-semibold text-ink hover:bg-paper">{channel.archived ? "Unarchive channel" : "Archive channel"}</button>}
          {isChannel && channel.isMember && <button onClick={onLeave} className="block w-full rounded-lg px-2 py-2 text-left font-semibold text-red-700 hover:bg-red-50">Leave channel</button>}
        </section>
      </div>
    </Shell>
  );
}
