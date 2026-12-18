
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ChannelView, Msg, Staff } from "@server/chat";
import Avatar from "./Avatar";
import Composer from "./Composer";
import MessageItem, { type ItemActions } from "./MessageItem";
import { AddPeople, Browse, Confirm, CreateChannel, EditChannel, NewDm } from "./dialogs";
import { DetailsPanel, PinsPanel, SearchPanel, ThreadPanel } from "./panels";
import { act, errorText, get } from "./api";
import { dayLabel, fromEditable, nameOf, sameDay } from "./format";

const CallStageLazy = lazy(() => import("./CallStage"));
const CallStage = (props: { room: string; video: boolean; onLeave: () => void }) => (
  <Suspense fallback={<div className="grid h-[420px] place-items-center text-teal-100/70">Connecting…</div>}>
    <CallStageLazy {...props} />
  </Suspense>
);

type Panel = { type: "thread"; id: string } | { type: "details" } | { type: "pins" } | { type: "search" } | null;
type Modal =
  | { type: "create" } | { type: "dm" } | { type: "browse" } | { type: "edit" } | { type: "add" }
  | { type: "confirm"; title: string; text: string; action: string; danger?: boolean; run: () => Promise<void> } | null;
type SyncRes = { now: string; channels: ChannelView[]; online: string[]; typing: string[]; changes: { main: Msg[]; replies: Msg[] } | null };

const byNum = (a: Msg, b: Msg) => Number(a.id) - Number(b.id);
function merge(list: Msg[], changed: Msg[], keepDeleted: (m: Msg) => boolean) {
  if (!changed.length) return list;
  const map = new Map(list.map((m) => [m.id, m]));
  for (const m of changed) {
    if (m.deletedAt && !keepDeleted(m)) map.delete(m.id);
    else map.set(m.id, m);
  }
  return [...map.values()].sort(byNum);
}
const GROUPS = ["Team", "States", "Districts"];

function Item({ c, activeId, online, onOpen }: { c: ChannelView; activeId: string | null; online: Set<string>; onOpen: (id: string) => void }) {
    const on = c.id === activeId;
    const bold = (c.unread > 0 && !c.muted) || c.mentions > 0;
    return (
      <li>
        <button onClick={() => onOpen(c.id)} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[14px] transition ${on ? "bg-teal-800 text-white" : bold ? "font-semibold text-ink hover:bg-teal-50" : c.muted ? "text-muted hover:bg-teal-50" : "text-ink/80 hover:bg-teal-50"}`}>
          {c.kind === "dm" ? (
            <Avatar id={c.dmUserId ?? c.id} name={c.name} size={20} online={online.has(c.dmUserId ?? "")} />
          ) : (
            <span className={`w-4 text-center ${on ? "text-gold-300" : "text-teal-700/70"}`}>{c.kind === "committee" ? "◆" : c.isPrivate ? "🔒" : "#"}</span>
          )}
          <span className="min-w-0 flex-1 truncate">{c.name}</span>
          {c.muted && !on && <span className="text-[11px]" title="Muted">🔕</span>}
          {c.mentions > 0 ? (
            <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{c.mentions}</span>
          ) : c.unread > 0 && !c.muted ? (
            <span className={`rounded-full px-1.5 text-[11px] font-bold ${on ? "bg-white/20" : "bg-teal-100 text-teal-900"}`}>{c.unread}</span>
          ) : null}
        </button>
      </li>
    );
  }

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center justify-between px-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{title}</p>
        {action}
      </div>
      <ul className="mt-1 space-y-0.5">{children}</ul>
    </div>
  );
}

export default function TeamRoom({
  me, staff, callsReady, canModerate, initialChannel, initialMessage,
}: { me: string; staff: Staff[]; callsReady: boolean; canModerate: boolean; initialChannel?: string; initialMessage?: string }) {
  const byId = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);
  const [channels, setChannels] = useState<ChannelView[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [hasOlder, setHasOlder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [unreadAfter, setUnreadAfter] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [threadMsgs, setThreadMsgs] = useState<Msg[]>([]);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [typing, setTyping] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [call, setCall] = useState<null | { video: boolean }>(null);
  const [version, setVersion] = useState(0);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [members, setMembers] = useState<string[]>([]);
  const [menu, setMenu] = useState(false);
  const [mobileList, setMobileList] = useState(!initialChannel);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const activeRef = useRef<string | null>(null);
  const threadRef = useRef<string | null>(null);
  const sinceRef = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const scrollMode = useRef<"bottom" | "keep" | "jump" | null>(null);
  const prevHeight = useRef(0);

  const channel = channels.find((c) => c.id === activeId) ?? null;
  const say = useCallback((t: string) => { setToast(t); setTimeout(() => setToast(null), 2500); }, []);

  /* ---------- polling ---------- */
  const sync = useCallback(async () => {
    const ch = activeRef.current;
    const th = threadRef.current;
    const d = await get<SyncRes>({ op: "sync", channel: ch ?? undefined, since: ch ? sinceRef.current ?? undefined : undefined, thread: th ?? undefined });
    setFailed(null);
    const active = d.channels.find((c) => c.id === ch);
    if (active && (active.unread || active.mentions) && document.visibilityState === "visible" && sinceRef.current) {
      active.unread = 0;
      active.mentions = 0;
      act("read", { channel: ch }).catch(() => {});
    }
    setChannels(d.channels);
    setOnline(new Set(d.online));
    setTyping(d.typing);
    if (d.changes && ch === activeRef.current && sinceRef.current) {
      sinceRef.current = d.now;
      if (d.changes.main.length) {
        if (!scrollMode.current) scrollMode.current = stick.current ? "bottom" : null;
        setMsgs((cur) => merge(cur, d.changes!.main, (m) => m.replyCount > 0));
      }
      if (th === threadRef.current && d.changes.replies.length) setThreadMsgs((cur) => merge(cur, d.changes!.replies, (m) => m.id === th));
    }
    return d.channels;
  }, []);

  /* ---------- open a channel ---------- */
  const openChannel = useCallback(async (id: string, opts: { highlight?: string; thread?: string | null; list?: ChannelView[] } = {}) => {
    const c = (opts.list ?? channels).find((x) => x.id === id);
    activeRef.current = id;
    sinceRef.current = null;
    threadRef.current = null;
    setActiveId(id);
    setMsgs([]);
    setHasOlder(false);
    setLoading(true);
    setEditing(null);
    setCall(null);
    setMenu(false);
    setMobileList(false);
    setTyping([]);
    setPanel((p) => (p?.type === "search" ? p : null));
    setUnreadAfter(c?.lastReadAt ?? null);
    setHighlight(opts.highlight ?? null);
    window.history.replaceState(null, "", `/admin/team-room?c=${encodeURIComponent(id)}`);
    try {
      let d = await get<{ now: string; messages: Msg[]; hasOlder: boolean }>({ op: "page", channel: id });
      let all = d.messages;
      // Jumping to an older message: load earlier pages until it is on screen.
      for (let i = 0; opts.highlight && !opts.thread && d.hasOlder && !all.some((m) => m.id === opts.highlight) && i < 10; i++) {
        d = { ...(await get<{ now: string; messages: Msg[]; hasOlder: boolean }>({ op: "page", channel: id, before: all[0]?.id })), now: d.now };
        all = [...d.messages, ...all];
      }
      if (activeRef.current !== id) return;
      scrollMode.current = opts.highlight ? "jump" : "bottom";
      setMsgs(all);
      setHasOlder(d.hasOlder);
      sinceRef.current = d.now;
      if (c?.isMember || c?.kind !== "channel") act("read", { channel: id }).catch(() => {});
      setChannels((cs) => cs.map((x) => (x.id === id ? { ...x, unread: 0, mentions: 0 } : x)));
      if (opts.thread) openThread(opts.thread);
    } catch (e) {
      setFailed(errorText(e));
    } finally {
      if (activeRef.current === id) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channels]);

  function openThread(id: string) {
    threadRef.current = id;
    setPanel({ type: "thread", id });
    setThreadMsgs([]);
    get<{ messages: Msg[] }>({ op: "thread", id }).then((d) => { if (threadRef.current === id) setThreadMsgs(d.messages); }).catch((e) => say(errorText(e)));
  }
  function closePanel() {
    threadRef.current = null;
    setPanel(null);
  }

  // First load, then poll every 3 seconds while the tab is visible.
  useEffect(() => {
    let stop = false;
    const boot = setTimeout(() => sync()
      .then((list) => {
        if (stop || activeRef.current) return;
        const first = (initialChannel && list.find((c) => c.id === initialChannel)) || list[0];
        if (first) openChannel(first.id, { list, highlight: initialMessage });
        else setLoading(false);
      })
      .catch((e) => setFailed(errorText(e))), 0);
    const t = setInterval(() => {
      if (!stop && document.visibilityState === "visible") sync().catch(() => setFailed("Connection lost. Retrying…"));
    }, 3000);
    return () => { stop = true; clearTimeout(boot); clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser tab title shows unread count.
  const totalUnread = channels.reduce((n, c) => n + (c.muted ? c.mentions : Math.max(c.unread, c.mentions)), 0);
  useEffect(() => { document.title = `${totalUnread ? `(${totalUnread}) ` : ""}Team room · PVP Control room`; }, [totalUnread]);

  // Scrolling: bottom on open/new messages, keep position when loading older, or jump to a linked message.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || !scrollMode.current) return;
    const mode = scrollMode.current;
    scrollMode.current = null;
    if (mode === "keep") { el.scrollTop = el.scrollHeight - prevHeight.current; return; }
    if (mode === "jump" && highlight) {
      const target = document.getElementById(`msg-${highlight}`);
      if (target) { target.scrollIntoView({ block: "center" }); return; }
    }
    const unread = document.getElementById("first-unread");
    if (mode !== "bottom" || !unread) el.scrollTop = el.scrollHeight;
    else if (msgs.length && unreadAfter) unread.scrollIntoView({ block: "center" });
    else el.scrollTop = el.scrollHeight;
  }, [msgs, highlight, unreadAfter]);

  async function loadOlder() {
    if (!activeId || !msgs.length || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const d = await get<{ messages: Msg[]; hasOlder: boolean }>({ op: "page", channel: activeId, before: msgs[0].id });
      prevHeight.current = listRef.current?.scrollHeight ?? 0;
      scrollMode.current = "keep";
      setMsgs((cur) => merge(cur, d.messages, (m) => m.replyCount > 0));
      setHasOlder(d.hasOlder);
    } catch (e) { say(errorText(e)); } finally { setLoadingOlder(false); }
  }

  /* ---------- message actions ---------- */
  const refresh = () => sync().catch(() => {});
  const actions: ItemActions = {
    onReact: (m, emoji) => { act("react", { id: m.id, emoji }).then(refresh).catch((e) => say(errorText(e))); },
    onOpenThread: (m) => openThread(m.id),
    onPin: (m) => { act("pin", { id: m.id }).then(() => { refresh(); setVersion((v) => v + 1); say(m.pinnedAt ? "Unpinned" : "Pinned to the channel"); }).catch((e) => say(errorText(e))); },
    onDelete: (m) => setModal({ type: "confirm", title: "Delete this message?", text: "It will be removed for everyone. This cannot be undone.", action: "Delete", danger: true, run: async () => { await act("delete", { id: m.id }); await refresh(); setVersion((v) => v + 1); } }),
    onSaveEdit: async (m, text) => {
      try { await act("edit", { id: m.id, body: fromEditable(text, staff) }); await refresh(); return true; } catch (e) { say(errorText(e)); return false; }
    },
    onCopyLink: (m) => {
      const url = `${window.location.origin}/admin/team-room?c=${encodeURIComponent(m.channelId)}&m=${m.parentId ?? m.id}`;
      navigator.clipboard?.writeText(url).then(() => say("Link copied"), () => say(url));
    },
  };

  const send = (parent: string | null) => async (text: string, files: string[]) => {
    if (!activeId) return false;
    await act("post", { channel: activeId, body: fromEditable(text, staff), parent, files });
    stick.current = true;
    await sync();
    if (parent) get<{ messages: Msg[] }>({ op: "thread", id: parent }).then((d) => { if (threadRef.current === parent) setThreadMsgs(d.messages); }).catch(() => {});
    return true;
  };
  const typingPing = () => { if (activeId) act("typing", { channel: activeId }).catch(() => {}); };

  function jump(m: Msg) {
    const top = m.parentId ?? m.id;
    if (m.channelId !== activeId) { openChannel(m.channelId, { highlight: top, thread: m.parentId ? m.parentId : null }); return; }
    if (m.parentId) { openThread(m.parentId); return; }
    if (msgs.some((x) => x.id === top)) { setHighlight(top); document.getElementById(`msg-${top}`)?.scrollIntoView({ block: "center", behavior: "smooth" }); }
    else openChannel(m.channelId, { highlight: top });
  }

  /* ---------- channel actions ---------- */
  const afterChange = async (open?: string) => {
    const list = await sync();
    setVersion((v) => v + 1);
    if (open) openChannel(open, { list });
  };
  const leave = () => channel && setModal({ type: "confirm", title: `Leave #${channel.name}?`, text: channel.isPrivate ? "It is private, so you will need someone to add you back." : "You can join again any time from Browse channels.", action: "Leave", danger: true,
    run: async () => { await act("leave", { channel: channel.id }); const list = await sync(); const next = list.find((c) => c.kind === "committee"); if (next) openChannel(next.id, { list }); closePanel(); } });
  const archive = () => channel && setModal({ type: "confirm", title: `${channel.archived ? "Unarchive" : "Archive"} #${channel.name}?`, text: channel.archived ? "People can post in it again." : "Nobody can post in it, but everyone can still read it.", action: channel.archived ? "Unarchive" : "Archive",
    run: async () => { await act("archive", { channel: channel.id, value: !channel.archived }); await afterChange(); } });
  const mute = () => channel && act("mute", { channel: channel.id, value: !channel.muted }).then(() => { refresh(); say(channel.muted ? "Unmuted" : "Muted. Only mentions will count."); }).catch((e) => say(errorText(e)));
  const removeMember = (user: string) => channel && setModal({ type: "confirm", title: `Remove ${nameOf(byId, user)}?`, text: `They will no longer be in #${channel.name}.`, action: "Remove", danger: true,
    run: async () => { await act("remove", { channel: channel.id, user }); await afterChange(); } });
  const onMembers = useCallback((ids: string[]) => setMembers(ids), []);

  /* ---------- sidebar ---------- */
  const committee = channels.filter((c) => c.kind === "committee");
  const myChannels = channels.filter((c) => c.kind === "channel" && c.isMember && !c.archived);
  const archived = channels.filter((c) => c.kind === "channel" && c.isMember && c.archived);
  const dms = channels
    .filter((c) => c.kind === "dm" && (c.lastMessageAt || c.dmUserId === me || c.unread || c.id === activeId))
    .sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""));

  const plus = (onClick: () => void, label: string) => <button onClick={onClick} title={label} aria-label={label} className="rounded-md px-1.5 text-lg leading-none text-teal-800 hover:bg-teal-50">+</button>;

  /* ---------- render ---------- */
  const firstUnread = unreadAfter ? msgs.find((m) => m.createdAt > unreadAfter && m.userId !== me && !m.deletedAt)?.id : undefined;
  const canPost = !!channel && !channel.archived && (channel.kind !== "channel" || channel.isMember);
  const lastMine = [...msgs].reverse().find((m) => m.userId === me && !m.deletedAt);
  const title = channel ? (channel.kind === "channel" ? `${channel.isPrivate ? "🔒 " : "# "}${channel.name}` : channel.name) : "";

  return (
    <div className="flex h-[calc(100dvh-4rem)] bg-paper">
      {/* Sidebar */}
      <aside className={`${mobileList ? "flex" : "hidden"} w-full shrink-0 flex-col border-r border-line bg-white lg:flex lg:w-72`}>
        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-5">
          <h1 className="whitespace-nowrap font-display text-xl font-semibold text-ink">Team room</h1>
          <button onClick={() => setModal({ type: "dm" })} className="whitespace-nowrap rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-teal-800">New message</button>
        </div>
        <button onClick={() => setPanel({ type: "search" })} className="mx-3 mb-3 flex items-center gap-2 rounded-xl bg-paper px-3 py-2 text-left text-sm text-muted ring-1 ring-line hover:ring-teal-600">🔍 Search messages</button>
        <nav aria-label="Rooms" className="flex-1 space-y-5 overflow-y-auto px-2 pb-6">
          {GROUPS.map((g) => {
            const list = committee.filter((c) => c.group === g);
            return list.length ? <Section key={g} title={g === "Team" ? "Committee rooms" : g}>{list.map((c) => <Item key={c.id} c={c} activeId={activeId} online={online} onOpen={(id) => openChannel(id)} />)}</Section> : null;
          })}
          <Section title="Channels" action={plus(() => setModal({ type: "create" }), "Create a channel")}>
            {myChannels.map((c) => <Item key={c.id} c={c} activeId={activeId} online={online} onOpen={(id) => openChannel(id)} />)}
            <li><button onClick={() => setModal({ type: "browse" })} className="w-full rounded-lg px-2.5 py-1.5 text-left text-[14px] text-teal-700 hover:bg-teal-50">Browse channels</button></li>
          </Section>
          <Section title="Direct messages" action={plus(() => setModal({ type: "dm" }), "New direct message")}>
            {dms.map((c) => <Item key={c.id} c={c} activeId={activeId} online={online} onOpen={(id) => openChannel(id)} />)}
            {!dms.length && <li className="px-2.5 py-1 text-[13px] text-muted">No conversations yet.</li>}
          </Section>
          {archived.length > 0 && (
            <div>
              <button onClick={() => setArchivedOpen((o) => !o)} className="px-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{archivedOpen ? "▾" : "▸"} Archived</button>
              {archivedOpen && <ul className="mt-1 space-y-0.5">{archived.map((c) => <Item key={c.id} c={c} activeId={activeId} online={online} onOpen={(id) => openChannel(id)} />)}</ul>}
            </div>
          )}
        </nav>
      </aside>

      {/* Conversation */}
      <section className={`${mobileList ? "hidden" : "flex"} min-w-0 flex-1 flex-col lg:flex`}>
        {failed && <p className="bg-red-50 px-6 py-2 text-sm text-red-800">{failed}</p>}
        {!channel ? (
          <div className="grid flex-1 place-items-center text-muted">{loading ? "Loading…" : "Pick a room on the left."}</div>
        ) : (
          <>
            <header className="flex flex-wrap items-center gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur lg:px-6">
              <button onClick={() => setMobileList(true)} className="rounded-lg px-2 py-1 text-teal-800 hover:bg-teal-50 lg:hidden" aria-label="Back to rooms">←</button>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-xl font-semibold text-ink">{title}{channel.archived && <span className="ml-2 rounded bg-paper px-2 py-0.5 align-middle font-sans text-[11px] text-muted ring-1 ring-line">Archived</span>}</h2>
                <p className="truncate text-[13px] text-muted">{channel.topic || channel.hint || (channel.kind === "dm" ? byId.get(channel.dmUserId ?? "")?.role : "")}</p>
              </div>
              <div className="flex items-center gap-1">
                {channel.kind !== "dm" && (
                  <button onClick={() => setPanel(panel?.type === "details" ? null : { type: "details" })} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold ${panel?.type === "details" ? "bg-teal-50 text-teal-900" : "text-ink hover:bg-paper"}`} title="Members and details">
                    👥 {channel.memberCount}
                  </button>
                )}
                <button onClick={() => setPanel(panel?.type === "pins" ? null : { type: "pins" })} className={`rounded-lg px-2.5 py-1.5 ${panel?.type === "pins" ? "bg-teal-50" : "hover:bg-paper"}`} title="Pinned messages" aria-label="Pinned messages">📌</button>
                <button onClick={() => setPanel(panel?.type === "search" ? null : { type: "search" })} className={`rounded-lg px-2.5 py-1.5 ${panel?.type === "search" ? "bg-teal-50" : "hover:bg-paper"}`} title="Search" aria-label="Search messages">🔍</button>
                <span className="relative">
                  <button onClick={() => setMenu((m) => !m)} className="rounded-lg px-2.5 py-1.5 text-ink hover:bg-paper" aria-label="More options">⋯</button>
                  {menu && (
                    <div className="absolute right-0 top-10 z-30 w-60 overflow-hidden rounded-xl bg-white py-1 text-sm shadow-lg ring-1 ring-line" onMouseLeave={() => setMenu(false)}>
                      {channel.kind === "dm" && <button onClick={() => { setPanel({ type: "details" }); setMenu(false); }} className="block w-full px-3 py-2 text-left hover:bg-paper">Details</button>}
                      {channel.isMember && <button onClick={() => { mute(); setMenu(false); }} className="block w-full px-3 py-2 text-left hover:bg-paper">{channel.muted ? "Unmute" : "Mute notifications"}</button>}
                      {channel.kind === "channel" && channel.isMember && !channel.archived && <button onClick={() => { setModal({ type: "add" }); setMenu(false); }} className="block w-full px-3 py-2 text-left hover:bg-paper">Add people</button>}
                      {channel.kind !== "dm" && !channel.archived && (channel.isMember || channel.kind === "committee") && <button onClick={() => { setModal({ type: "edit" }); setMenu(false); }} className="block w-full px-3 py-2 text-left hover:bg-paper">{channel.canManage ? "Edit name and description" : "Edit topic"}</button>}
                      {channel.canManage && <button onClick={() => { archive(); setMenu(false); }} className="block w-full px-3 py-2 text-left hover:bg-paper">{channel.archived ? "Unarchive channel" : "Archive channel"}</button>}
                      {channel.kind === "channel" && channel.isMember && <button onClick={() => { leave(); setMenu(false); }} className="block w-full px-3 py-2 text-left text-red-700 hover:bg-red-50">Leave channel</button>}
                    </div>
                  )}
                </span>
                <span className="mx-1 h-6 w-px bg-line" />
                {call ? (
                  <button onClick={() => setCall(null)} className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">Leave call</button>
                ) : (
                  <>
                    <button disabled={!callsReady || channel.archived} onClick={() => setCall({ video: false })} title={callsReady ? "Start or join a voice call" : "Calls are not set up yet"} className="rounded-full px-3.5 py-2 text-sm font-semibold text-teal-800 ring-1 ring-teal-700 hover:bg-teal-50 disabled:opacity-40">Voice</button>
                    <button disabled={!callsReady || channel.archived} onClick={() => setCall({ video: true })} title={callsReady ? "Start or join a video call" : "Calls are not set up yet"} className="rounded-full bg-gold-500 px-3.5 py-2 text-sm font-semibold text-teal-950 hover:bg-gold-400 disabled:opacity-40">Video</button>
                  </>
                )}
              </div>
            </header>
            {!callsReady && <p className="border-b border-gold-100 bg-gold-50 px-6 py-1.5 text-[13px] text-ink/80">Voice and video calls switch on once the LiveKit keys are added to the website settings. Chat works now.</p>}
            {call && activeId && (
              <div className="border-b border-black/20 bg-teal-950" data-lk-theme="default">
                <CallStage room={activeId} video={call.video} onLeave={() => setCall(null)} />
              </div>
            )}

            <div className="flex min-h-0 flex-1">
              <div className="flex min-w-0 flex-1 flex-col">
                <div
                  ref={listRef}
                  onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120; }}
                  className="flex-1 overflow-y-auto pb-4"
                  aria-live="polite"
                >
                  {hasOlder && (
                    <p className="py-3 text-center">
                      <button onClick={loadOlder} disabled={loadingOlder} className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-teal-800 ring-1 ring-line hover:ring-teal-600">{loadingOlder ? "Loading…" : "Load earlier messages"}</button>
                    </p>
                  )}
                  {!hasOlder && !loading && (
                    <div className="px-6 pb-2 pt-8">
                      <p className="font-display text-2xl font-semibold text-ink">{channel.kind === "dm" ? (channel.dmUserId === me ? "Your private notepad" : `This is the start of your conversation with ${channel.name}`) : `Welcome to ${title}`}</p>
                      <p className="mt-1 text-muted">{channel.kind === "dm" ? "Only the two of you can see these messages." : channel.description || channel.hint}</p>
                    </div>
                  )}
                  {loading && <p className="mt-16 text-center text-muted">Loading messages…</p>}
                  {msgs.map((m, i) => {
                    const prev = msgs[i - 1];
                    const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
                    const unread = m.id === firstUnread;
                    const compact = !!prev && !newDay && !unread && prev.userId === m.userId && !prev.deletedAt && !m.pinnedAt && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60e3;
                    return (
                      <div key={m.id}>
                        {newDay && (
                          <div className="my-4 flex items-center gap-3 px-6"><span className="h-px flex-1 bg-line" /><span className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-muted ring-1 ring-line">{dayLabel(m.createdAt)}</span><span className="h-px flex-1 bg-line" /></div>
                        )}
                        {unread && <div id="first-unread" className="my-1 flex items-center gap-2 px-5"><span className="h-px flex-1 bg-red-400" /><span className="text-[11px] font-bold uppercase tracking-wider text-red-600">New</span></div>}
                        <MessageItem m={m} me={me} byId={byId} online={online} canModerate={canModerate} compact={compact} highlight={highlight === m.id} editing={editing === m.id} setEditing={setEditing} actions={actions} />
                      </div>
                    );
                  })}
                </div>
                <p className="h-5 px-6 text-[12px] text-muted" aria-live="polite">
                  {typing.length > 0 && `${typing.map((u) => nameOf(byId, u)).slice(0, 3).join(", ")} ${typing.length === 1 ? "is" : "are"} typing…`}
                </p>
                {channel.kind === "channel" && !channel.isMember && !channel.archived ? (
                  <div className="m-4 flex items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-line">
                    <p className="text-ink">You are viewing <b>#{channel.name}</b>.</p>
                    <button onClick={async () => { await act("join", { channel: channel.id }); await afterChange(); }} className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">Join channel</button>
                  </div>
                ) : (
                  <Composer
                    key={channel.id}
                    channelId={channel.id}
                    draftKey={channel.id}
                    staff={staff}
                    disabled={!canPost}
                    placeholder={channel.archived ? "This channel is archived" : channel.kind === "channel" ? `Message #${channel.name}` : `Message ${channel.name}`}
                    onSend={send(null)}
                    onTyping={typingPing}
                    onEditLast={lastMine ? () => setEditing(lastMine.id) : undefined}
                  />
                )}
              </div>

              {panel?.type === "thread" && (
                <ThreadPanel channel={channel} msgs={threadMsgs} me={me} byId={byId} staff={staff} online={online} canModerate={canModerate}
                  editing={editing} setEditing={setEditing} actions={actions} onClose={closePanel} onSend={send(panel.id)} onTyping={typingPing} />
              )}
              {panel?.type === "pins" && <PinsPanel channel={channel} version={version} byId={byId} me={me} onClose={closePanel} onJump={jump} />}
              {panel?.type === "search" && <SearchPanel channel={channel} channels={channels} byId={byId} me={me} onClose={closePanel} onJump={jump} />}
              {panel?.type === "details" && (
                <DetailsPanel channel={channel} version={version} byId={byId} me={me} online={online} onClose={closePanel}
                  onEdit={() => setModal({ type: "edit" })} onAdd={() => setModal({ type: "add" })} onRemove={removeMember}
                  onMute={mute} onLeave={leave} onArchive={archive} onMembers={onMembers} />
              )}
            </div>
          </>
        )}
      </section>


      {modal?.type === "create" && <CreateChannel me={me} staff={staff} online={online} onClose={() => setModal(null)} onCreated={(id) => { setModal(null); afterChange(id); }} />}
      {modal?.type === "dm" && <NewDm me={me} staff={staff} online={online} onClose={() => setModal(null)} onOpen={(id) => { setModal(null); afterChange(id); }} />}
      {modal?.type === "browse" && (
        <Browse channels={channels} onClose={() => setModal(null)} onOpen={async (id, join) => {
          setModal(null);
          try { if (join) await act("join", { channel: id }); await afterChange(id); } catch (e) { say(errorText(e)); }
        }} />
      )}
      {modal?.type === "edit" && channel && <EditChannel channel={channel} onClose={() => setModal(null)} onSaved={() => afterChange()} />}
      {modal?.type === "add" && channel && <AddPeople channel={channel} staff={staff} members={members} online={online} onClose={() => setModal(null)} onDone={() => afterChange()} />}
      {modal?.type === "confirm" && <Confirm title={modal.title} text={modal.text} action={modal.action} danger={modal.danger} onConfirm={modal.run} onClose={() => setModal(null)} />}
      {toast && <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-teal-950 px-5 py-2.5 text-sm font-semibold text-white shadow-lg">{toast}</div>}
    </div>
  );
}
