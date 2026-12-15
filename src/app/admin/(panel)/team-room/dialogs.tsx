"use client";

import { useState, type ReactNode } from "react";
import type { ChannelView, Staff } from "@/lib/chat";
import Avatar from "./Avatar";
import { act, errorText } from "./api";

export function Modal({ title, sub, onClose, children, footer, wide }: { title: string; sub?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-teal-950/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full ${wide ? "max-w-xl" : "max-w-md"} overflow-hidden rounded-2xl bg-white shadow-2xl`} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
            {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-muted hover:bg-paper" aria-label="Close">✕</button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-paper/60 px-6 py-3">{footer}</div>}
      </div>
    </div>
  );
}

const btn = "rounded-xl px-4 py-2 text-sm font-semibold";
export const Primary = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} className={`${btn} bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40 ${p.className ?? ""}`} />;
export const Secondary = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} className={`${btn} text-ink ring-1 ring-line hover:bg-white ${p.className ?? ""}`} />;
const Danger = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} className={`${btn} bg-red-700 text-white hover:bg-red-800 disabled:opacity-40`} />;
const input = "w-full rounded-xl bg-paper px-3 py-2.5 ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-teal-600";

export function Confirm({ title, text, action, danger, onConfirm, onClose }: { title: string; text: string; action: string; danger?: boolean; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const B = danger ? Danger : Primary;
  return (
    <Modal title={title} onClose={onClose} footer={<><Secondary onClick={onClose}>Cancel</Secondary><B disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); onClose(); } catch (e) { setErr(errorText(e)); setBusy(false); } }}>{action}</B></>}>
      <p className="text-ink/80">{text}</p>
      {err && <p role="alert" className="mt-3 text-sm text-red-700">{err}</p>}
    </Modal>
  );
}

function PeoplePicker({ staff, exclude, picked, setPicked, online }: { staff: Staff[]; exclude: Set<string>; picked: string[]; setPicked: (p: string[]) => void; online: Set<string> }) {
  const [q, setQ] = useState("");
  const list = staff.filter((s) => !exclude.has(s.id) && (s.name + " " + s.role).toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the team by name or role" className={input} aria-label="Search the team" />
      <ul className="mt-2 max-h-60 space-y-0.5 overflow-y-auto">
        {list.map((s) => {
          const on = picked.includes(s.id);
          return (
            <li key={s.id}>
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 ${on ? "bg-teal-50" : "hover:bg-paper"}`}>
                <input type="checkbox" checked={on} onChange={() => setPicked(on ? picked.filter((x) => x !== s.id) : [...picked, s.id])} className="accent-teal-700" />
                <Avatar id={s.id} name={s.name} size={28} online={online.has(s.id)} />
                <span className="font-semibold text-ink">{s.name}</span>
                <span className="text-[12px] text-muted">{s.role}</span>
              </label>
            </li>
          );
        })}
        {!list.length && <li className="px-2 py-3 text-sm text-muted">Nobody else to add.</li>}
      </ul>
    </div>
  );
}

export function CreateChannel({ me, staff, online, onClose, onCreated }: { me: string; staff: Staff[]; online: Set<string>; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPrivate, setPrivate] = useState(false);
  const [people, setPeople] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true);
    try {
      const { id } = await act<{ id: string }>("create", { name, description, isPrivate, members: people });
      onCreated(id);
    } catch (e) { setErr(errorText(e)); setBusy(false); }
  }
  return (
    <Modal wide title="Create a channel" sub="Channels are for a topic, a campaign or a working group." onClose={onClose}
      footer={<><Secondary onClick={onClose}>Cancel</Secondary><Primary disabled={busy || !name.trim()} onClick={create}>Create channel</Primary></>}>
      <div className="space-y-4">
        <label className="block">
          <span className="text-sm font-semibold text-ink">Name</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. guntur-padayatra" className={`${input} mt-1`} />
          <span className="mt-1 block text-[12px] text-muted">Lowercase letters, numbers, - and _.</span>
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-ink">Description (optional)</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={250} rows={2} className={`${input} mt-1`} />
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} className="mt-1 accent-teal-700" />
          <span><span className="font-semibold text-ink">Make private</span><span className="block text-[13px] text-muted">Only people you add can see it. Otherwise anyone in the control room can find and join it.</span></span>
        </label>
        <div>
          <p className="mb-1 text-sm font-semibold text-ink">Add people (optional)</p>
          <PeoplePicker staff={staff} exclude={new Set([me])} picked={people} setPicked={setPeople} online={online} />
        </div>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      </div>
    </Modal>
  );
}

export function EditChannel({ channel, onClose, onSaved }: { channel: ChannelView; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(channel.name);
  const [description, setDescription] = useState(channel.description ?? "");
  const [topic, setTopic] = useState(channel.topic ?? "");
  const [err, setErr] = useState<string | null>(null);
  const manage = channel.canManage;
  async function save() {
    try {
      await act("update", { channel: channel.id, topic, ...(manage ? { name, description } : {}) });
      onSaved();
      onClose();
    } catch (e) { setErr(errorText(e)); }
  }
  return (
    <Modal title={manage ? "Edit channel" : "Edit topic"} onClose={onClose} footer={<><Secondary onClick={onClose}>Cancel</Secondary><Primary onClick={save}>Save</Primary></>}>
      <div className="space-y-4">
        {manage && (
          <>
            <label className="block"><span className="text-sm font-semibold">Name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={`${input} mt-1`} /></label>
            <label className="block"><span className="text-sm font-semibold">Description</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={250} rows={2} className={`${input} mt-1`} /></label>
          </>
        )}
        <label className="block"><span className="text-sm font-semibold">Topic</span><input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={250} placeholder="What the team is working on right now" className={`${input} mt-1`} /></label>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      </div>
    </Modal>
  );
}

export function AddPeople({ channel, staff, members, online, onClose, onDone }: { channel: ChannelView; staff: Staff[]; members: string[]; online: Set<string>; onClose: () => void; onDone: () => void }) {
  const [people, setPeople] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal title={`Add people to #${channel.name}`} onClose={onClose}
      footer={<><Secondary onClick={onClose}>Cancel</Secondary><Primary disabled={!people.length} onClick={async () => { try { await act("add", { channel: channel.id, members: people }); onDone(); onClose(); } catch (e) { setErr(errorText(e)); } }}>Add {people.length || ""}</Primary></>}>
      <PeoplePicker staff={staff} exclude={new Set(members)} picked={people} setPicked={setPeople} online={online} />
      {err && <p role="alert" className="mt-3 text-sm text-red-700">{err}</p>}
    </Modal>
  );
}

export function NewDm({ me, staff, online, onClose, onOpen }: { me: string; staff: Staff[]; online: Set<string>; onClose: () => void; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const list = staff.filter((s) => (s.name + " " + s.role).toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal title="New direct message" sub="Message one teammate privately. Pick yourself for a private notepad." onClose={onClose}>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a teammate" className={input} aria-label="Find a teammate" />
      <ul className="mt-2 space-y-0.5">
        {list.map((s) => (
          <li key={s.id}>
            <button onClick={async () => { try { const { id } = await act<{ id: string }>("dm", { user: s.id }); onOpen(id); } catch (e) { setErr(errorText(e)); } }} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-paper">
              <Avatar id={s.id} name={s.name} size={32} online={online.has(s.id)} />
              <span className="font-semibold text-ink">{s.name}{s.id === me && <span className="font-normal text-muted"> (you)</span>}</span>
              <span className="text-[12px] text-muted">{s.role}</span>
            </button>
          </li>
        ))}
      </ul>
      {err && <p role="alert" className="mt-3 text-sm text-red-700">{err}</p>}
    </Modal>
  );
}

export function Browse({ channels, onClose, onOpen }: { channels: ChannelView[]; onClose: () => void; onOpen: (id: string, join: boolean) => void }) {
  const [q, setQ] = useState("");
  const list = channels.filter((c) => c.kind === "channel" && (c.name + " " + (c.description ?? "")).toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal wide title="Browse channels" onClose={onClose}>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search channels" className={input} aria-label="Search channels" />
      <ul className="mt-3 divide-y divide-line">
        {list.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{c.isPrivate ? "🔒" : "#"} {c.name}{c.archived && <span className="ml-2 rounded bg-paper px-1.5 text-[11px] text-muted">Archived</span>}</p>
              <p className="truncate text-[13px] text-muted">{c.memberCount} {c.memberCount === 1 ? "member" : "members"}{c.description ? ` · ${c.description}` : ""}</p>
            </div>
            {c.isMember ? <Secondary onClick={() => onOpen(c.id, false)}>Open</Secondary> : <Primary disabled={c.archived} onClick={() => onOpen(c.id, true)}>Join</Primary>}
          </li>
        ))}
        {!list.length && <li className="py-6 text-center text-sm text-muted">No channels yet. Create the first one.</li>}
      </ul>
    </Modal>
  );
}
