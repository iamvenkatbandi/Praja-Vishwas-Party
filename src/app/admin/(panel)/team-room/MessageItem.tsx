"use client";

import { useState } from "react";
import type { Msg, Staff } from "@/lib/chat";
import Avatar from "./Avatar";
import MessageBody from "./MessageBody";
import { EMOJI, QUICK, fileSize, fullTime, nameOf, timeLabel, toEditable } from "./format";

export type ItemActions = {
  onReact: (m: Msg, emoji: string) => void;
  onOpenThread?: (m: Msg) => void;
  onPin: (m: Msg) => void;
  onDelete: (m: Msg) => void;
  onSaveEdit: (m: Msg, text: string) => Promise<boolean>;
  onCopyLink: (m: Msg) => void;
};

const fileUrl = (id: string) => `/admin/room-api/files/${id}`;

function Attachments({ m }: { m: Msg }) {
  if (!m.attachments.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {m.attachments.map((a) =>
        /^image\/(png|jpe?g|gif|webp|avif)$/.test(a.type) ? (
          <a key={a.id} href={fileUrl(a.id)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl ring-1 ring-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fileUrl(a.id)} alt={a.name} className="max-h-64 max-w-[320px] object-cover" loading="lazy" />
          </a>
        ) : (
          <a key={a.id} href={`${fileUrl(a.id)}?download=1`} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-line hover:ring-teal-600">
            <span className="grid size-9 place-items-center rounded-lg bg-teal-50 text-[11px] font-bold uppercase text-teal-800">{(a.name.split(".").pop() || "file").slice(0, 4)}</span>
            <span className="min-w-0">
              <span className="block max-w-[220px] truncate text-sm font-semibold text-ink">{a.name}</span>
              <span className="block text-[12px] text-muted">{fileSize(a.size)} · Download</span>
            </span>
          </a>
        ),
      )}
    </div>
  );
}

function EditBox({ initial, onSave, onDone }: { initial: string; onSave: (t: string) => Promise<boolean>; onDone: () => void }) {
  const [draft, setDraft] = useState(initial);
  const save = async () => { if (draft.trim() && (await onSave(draft))) onDone(); };
  return (
    <div className="mt-1">
      <textarea
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); }
          if (e.key === "Escape") onDone();
        }}
        rows={3}
        maxLength={4000}
        aria-label="Edit message"
        className="w-full resize-y rounded-xl bg-white px-3 py-2 ring-2 ring-teal-600 focus:outline-none"
      />
      <div className="mt-1.5 flex gap-2 text-sm">
        <button onClick={save} className="rounded-lg bg-teal-700 px-3 py-1.5 font-semibold text-white hover:bg-teal-800">Save</button>
        <button onClick={onDone} className="rounded-lg px-3 py-1.5 font-semibold text-ink ring-1 ring-line hover:bg-paper">Cancel</button>
        <span className="self-center text-[12px] text-muted">Enter to save · Esc to cancel</span>
      </div>
    </div>
  );
}

export default function MessageItem({
  m, me, byId, online, canModerate, compact, highlight, inThread, editing, setEditing, actions,
}: {
  m: Msg; me: string; byId: Map<string, Staff>; online: Set<string>; canModerate: boolean; compact: boolean;
  highlight?: boolean; inThread?: boolean; editing: boolean; setEditing: (id: string | null) => void; actions: ItemActions;
}) {
  const [picker, setPicker] = useState(false);
  const [menu, setMenu] = useState(false);
  const mine = m.userId === me;
  const name = nameOf(byId, m.userId);

  if (m.deletedAt) {
    return (
      <div className="px-5 py-1.5 text-sm italic text-muted">
        This message was deleted.
        {m.replyCount > 0 && !inThread && actions.onOpenThread && (
          <button onClick={() => actions.onOpenThread!(m)} className="ml-2 not-italic font-semibold text-teal-700 hover:underline">{m.replyCount} {m.replyCount === 1 ? "reply" : "replies"}</button>
        )}
      </div>
    );
  }

  return (
    <div
      id={`msg-${m.id}`}
      className={`group relative flex gap-3 px-5 ${compact ? "py-0.5" : "pt-3 pb-0.5"} ${highlight ? "bg-gold-50" : m.pinnedAt ? "bg-gold-50/40" : "hover:bg-teal-50/40"}`}
      onMouseLeave={() => { setPicker(false); setMenu(false); }}
    >
      <div className="w-9 shrink-0">
        {compact ? (
          <span className="invisible block pt-1 text-right text-[10px] tabular-nums text-muted group-hover:visible">{timeLabel(m.createdAt)}</span>
        ) : (
          <Avatar id={m.userId || "x"} name={name} online={m.userId ? online.has(m.userId) : undefined} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        {m.pinnedAt && <p className="text-[11px] font-semibold text-gold-800">📌 Pinned by {nameOf(byId, m.pinnedBy, "someone")}</p>}
        {!compact && (
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold text-ink">{name}{mine && <span className="font-normal text-muted"> (you)</span>}</span>
            <span className="text-[12px] text-muted">{m.userId ? byId.get(m.userId)?.role : ""}</span>
            <span className="text-[12px] text-muted" title={fullTime(m.createdAt)}>{timeLabel(m.createdAt)}</span>
          </p>
        )}
        {editing ? (
          <EditBox initial={toEditable(m.body, byId)} onSave={(text) => actions.onSaveEdit(m, text)} onDone={() => setEditing(null)} />
        ) : (
          <>
            {m.body && <MessageBody body={m.body} byId={byId} me={me} />}
            {m.editedAt && <span className="text-[11px] text-muted" title={`Edited ${fullTime(m.editedAt)}`}>(edited)</span>}
          </>
        )}
        <Attachments m={m} />
        {m.reactions.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {m.reactions.map((r) => {
              const mineR = r.users.includes(me);
              return (
                <button
                  key={r.emoji}
                  onClick={() => actions.onReact(m, r.emoji)}
                  title={`${r.users.map((u) => (u === me ? "You" : nameOf(byId, u))).join(", ")} reacted with ${r.emoji}`}
                  className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] ring-1 ${mineR ? "bg-teal-50 ring-teal-600 text-teal-900" : "bg-white ring-line text-ink hover:ring-teal-400"}`}
                >
                  <span>{r.emoji}</span><span className="tabular-nums font-semibold">{r.count}</span>
                </button>
              );
            })}
          </div>
        )}
        {!inThread && m.replyCount > 0 && actions.onOpenThread && (
          <button onClick={() => actions.onOpenThread!(m)} className="mt-1.5 flex items-center gap-2 rounded-lg px-1 py-0.5 text-[13px] hover:bg-white hover:ring-1 hover:ring-line">
            <span className="flex -space-x-1.5">{m.replyUsers.map((u) => <Avatar key={u} id={u} name={nameOf(byId, u)} size={20} />)}</span>
            <span className="font-semibold text-teal-700">{m.replyCount} {m.replyCount === 1 ? "reply" : "replies"}</span>
            {m.lastReplyAt && <span className="text-muted">Last reply {timeLabel(m.lastReplyAt)}</span>}
          </button>
        )}
      </div>

      {!editing && (
        <div className="absolute -top-3 right-4 z-10 hidden items-center gap-0.5 rounded-xl bg-white p-0.5 shadow-md ring-1 ring-line group-hover:flex group-focus-within:flex">
          {QUICK.slice(0, 3).map((e) => (
            <button key={e} onClick={() => actions.onReact(m, e)} className="rounded-lg px-1.5 py-1 hover:bg-paper" aria-label={`React with ${e}`}>{e}</button>
          ))}
          <button onClick={() => { setPicker((p) => !p); setMenu(false); }} className="rounded-lg px-1.5 py-1 text-sm text-muted hover:bg-paper" aria-label="More reactions">😊+</button>
          {!inThread && !m.parentId && actions.onOpenThread && (
            <button onClick={() => actions.onOpenThread!(m)} className="rounded-lg px-2 py-1 text-[13px] font-semibold text-teal-800 hover:bg-paper">Reply</button>
          )}
          <button onClick={() => { setMenu((x) => !x); setPicker(false); }} className="rounded-lg px-2 py-1 text-muted hover:bg-paper" aria-label="More actions">⋯</button>
          {picker && (
            <div className="absolute right-0 top-9 grid w-64 grid-cols-8 gap-0.5 rounded-xl bg-white p-2 shadow-lg ring-1 ring-line">
              {EMOJI.map((e) => <button key={e} onClick={() => { actions.onReact(m, e); setPicker(false); }} className="rounded p-1 text-lg hover:bg-paper">{e}</button>)}
            </div>
          )}
          {menu && (
            <div className="absolute right-0 top-9 w-52 overflow-hidden rounded-xl bg-white py-1 text-sm shadow-lg ring-1 ring-line">
              {mine && <button onClick={() => { setEditing(m.id); setMenu(false); }} className="block w-full px-3 py-2 text-left hover:bg-paper">Edit message</button>}
              <button onClick={() => { actions.onPin(m); setMenu(false); }} className="block w-full px-3 py-2 text-left hover:bg-paper">{m.pinnedAt ? "Unpin from channel" : "Pin to channel"}</button>
              <button onClick={() => { actions.onCopyLink(m); setMenu(false); }} className="block w-full px-3 py-2 text-left hover:bg-paper">Copy link</button>
              {(mine || canModerate) && <button onClick={() => { actions.onDelete(m); setMenu(false); }} className="block w-full px-3 py-2 text-left text-red-700 hover:bg-red-50">Delete message</button>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
