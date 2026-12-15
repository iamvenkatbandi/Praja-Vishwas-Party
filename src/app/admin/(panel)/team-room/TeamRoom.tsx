"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { ChatMessage } from "@/lib/db";

const CallStage = dynamic(() => import("./CallStage"), { ssr: false, loading: () => <div className="h-[420px] grid place-items-center text-teal-100/70">Connecting…</div> });

type Room = { id: string; name: string; group: string; hint: string };

const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const hue = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

export default function TeamRoom({ me, rooms, callsReady }: { me: { id: string; name: string }; rooms: Room[]; callsReady: boolean }) {
  const [roomId, setRoomId] = useState(rooms[0]?.id);
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [call, setCall] = useState<null | { video: boolean }>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | undefined>(undefined);
  const room = rooms.find((r) => r.id === roomId);

  const router = useRouter();

  const apply = useCallback((messages: ChatMessage[], reset: boolean) => {
    if (messages.length) lastId.current = messages[messages.length - 1].id;
    setMsgs((cur) => {
      const base = reset ? [] : cur;
      const seen = new Set(base.map((m) => m.id));
      return [...base, ...messages.filter((m) => !seen.has(m.id))];
    });
  }, []);

  const fetchNew = useCallback(async (room: string, after?: string): Promise<ChatMessage[] | null> => {
    const q = new URLSearchParams({ room });
    if (after) q.set("after", after);
    const res = await fetch(`/admin/room-api/messages?${q}`, { cache: "no-store" });
    if (res.status === 401) { router.push("/admin/login"); return null; }
    if (!res.ok) return null;
    return ((await res.json()) as { messages: ChatMessage[] }).messages;
  }, [router]);

  // Load the room, then check for new messages every 3 seconds while the tab is visible.
  useEffect(() => {
    if (!roomId) return;
    lastId.current = undefined;
    let stop = false;
    fetchNew(roomId).then((m) => { if (!stop && m) apply(m, true); }).catch(() => {});
    const t = setInterval(() => {
      if (stop || document.visibilityState !== "visible") return;
      fetchNew(roomId, lastId.current).then((m) => { if (!stop && m) apply(m, false); }).catch(() => {});
    }, 3000);
    return () => { stop = true; clearInterval(t); };
  }, [roomId, fetchNew, apply]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !roomId) return;
    setSending(true);
    setError(null);
    const res = await fetch("/admin/room-api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room: roomId, body }) });
    setSending(false);
    if (!res.ok) return setError(res.status === 429 ? "You are sending too fast. Wait a moment." : "Message not sent. Try again.");
    setText("");
    const m = await fetchNew(roomId, lastId.current);
    if (m) apply(m, false);
  }

  const groups = useMemo(() => {
    const g = new Map<string, Room[]>();
    for (const r of rooms) g.set(r.group, [...(g.get(r.group) || []), r]);
    return [...g.entries()];
  }, [rooms]);

  return (
    <div className="h-[100dvh] flex flex-col lg:flex-row bg-paper">
      {/* Committee list */}
      <aside className="lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-line bg-white overflow-y-auto">
        <div className="p-5">
          <h1 className="font-display text-2xl font-semibold">Team room</h1>
          <p className="text-[13px] text-muted mt-1">Rooms follow the party committees. Only people in a committee can read it.</p>
        </div>
        <nav className="px-3 pb-5 flex lg:flex-col gap-4 overflow-x-auto">
          {groups.map(([g, rs]) => (
            <div key={g} className="min-w-[200px] lg:min-w-0">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{g}</p>
              <ul className="mt-1.5 space-y-1">
                {rs.map((r) => (
                  <li key={r.id}>
                    <button
                      onClick={() => { setRoomId(r.id); setCall(null); }}
                      className={`w-full text-left rounded-xl px-3 py-2.5 transition ${r.id === roomId ? "bg-teal-800 text-white shadow" : "hover:bg-teal-50 text-ink"}`}
                    >
                      <span className="flex items-center gap-2 font-semibold">
                        <span className={`size-2 rounded-full ${r.id === roomId ? "bg-gold-400" : "bg-teal-600/40"}`} />
                        {r.name}
                      </span>
                      <span className={`block text-[12px] mt-0.5 ${r.id === roomId ? "text-teal-100/80" : "text-muted"}`}>{r.hint}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      {/* Room */}
      <section className="flex-1 min-w-0 flex flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-line bg-white/80 backdrop-blur">
          <div>
            <h2 className="font-display text-xl font-semibold">{room?.name}</h2>
            <p className="text-[13px] text-muted">{room?.hint}</p>
          </div>
          <div className="flex gap-2">
            {call ? (
              <button onClick={() => setCall(null)} className="rounded-full bg-red-600 text-white px-5 py-2.5 font-semibold hover:bg-red-700">Leave call</button>
            ) : (
              <>
                <button disabled={!callsReady} onClick={() => setCall({ video: false })} title={callsReady ? "" : "Calls are not set up yet"} className="rounded-full ring-1 ring-teal-700 text-teal-800 px-5 py-2.5 font-semibold hover:bg-teal-50 disabled:opacity-40">Voice call</button>
                <button disabled={!callsReady} onClick={() => setCall({ video: true })} title={callsReady ? "" : "Calls are not set up yet"} className="rounded-full bg-gold-500 text-teal-950 px-5 py-2.5 font-semibold hover:bg-gold-400 disabled:opacity-40">Video call</button>
              </>
            )}
          </div>
        </header>
        {!callsReady && <p className="px-6 py-2 text-[13px] bg-gold-50 text-ink/80 border-b border-gold-100">Voice and video calls switch on once the LiveKit keys are added to the website settings. Chat works now.</p>}

        {call && roomId && (
          <div className="bg-teal-950 border-b border-black/20" data-lk-theme="default">
            <CallStage room={roomId} video={call.video} onLeave={() => setCall(null)} />
          </div>
        )}

        <div ref={listRef} className="flex-1 overflow-y-auto px-6 py-6 space-y-1" aria-live="polite">
          {msgs.length === 0 && <p className="text-center text-muted mt-20">No messages yet. Say hello to the {room?.name} team.</p>}
          {msgs.map((m, i) => {
            const prev = msgs[i - 1];
            const newDay = !prev || day(prev.at) !== day(m.at);
            const grouped = prev && !newDay && prev.by === m.by && new Date(m.at).getTime() - new Date(prev.at).getTime() < 5 * 60e3;
            const mine = m.by === me.id;
            return (
              <div key={m.id}>
                {newDay && <p className="text-center my-5"><span className="rounded-full bg-white ring-1 ring-line px-3 py-1 text-[12px] text-muted">{day(m.at)}</span></p>}
                <div className={`flex gap-3 ${mine ? "flex-row-reverse" : ""} ${grouped ? "" : "mt-4"}`}>
                  <span className={`size-9 shrink-0 rounded-full grid place-items-center text-[12px] font-bold text-white ${grouped ? "invisible" : ""}`} style={{ background: `hsl(${hue(m.by)} 45% 38%)` }}>{initials(m.byName)}</span>
                  <div className={`max-w-[75%] ${mine ? "items-end text-right" : ""} flex flex-col`}>
                    {!grouped && <p className="text-[12px] text-muted mb-1"><span className="font-semibold text-ink">{mine ? "You" : m.byName}</span> · {m.byRole} · {time(m.at)}</p>}
                    <p className={`inline-block whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed text-left ${mine ? "bg-teal-700 text-white rounded-tr-md" : "bg-white ring-1 ring-line rounded-tl-md"}`}>{m.body}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={send} className="border-t border-line bg-white px-4 py-3 flex gap-2 items-end">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }}
            rows={1}
            maxLength={4000}
            placeholder={`Message ${room?.name ?? ""}`}
            aria-label="Message"
            className="flex-1 resize-none rounded-2xl bg-paper px-4 py-3 ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-teal-600 max-h-40"
          />
          <button disabled={sending || !text.trim()} className="rounded-2xl bg-teal-700 text-white px-5 py-3 font-semibold hover:bg-teal-800 disabled:opacity-40">Send</button>
        </form>
        {error && <p role="alert" className="px-6 pb-3 text-sm text-red-700 bg-white">{error}</p>}
      </section>
    </div>
  );
}
