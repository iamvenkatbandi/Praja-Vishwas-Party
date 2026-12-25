import { useActionState, useState } from "react";
import { Form, useSearchParams } from "react-router";
import { CalendarPlus, CircleCheck, CircleDashed, Hourglass, MessageCircle, UserRound } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { decideWork, linkStaffMember, recordWork, saveWorkDays } from "@/actions";
import { workKinds, workLabel } from "@/content/work";
import { useView } from "@/lib/api";
import { duties, dutyKeys, levelLabels } from "@/lib/duties";
import { whatsappShare } from "@/lib/referral";
import { Card, PageHead, StatCard, btn, cx, fmtDate, input, primary, secondary, table } from "./ui";
import { DaysBar, LevelBadge, fmtDay } from "./MemberWork";

const areaNames: Record<string, string> = {
  member: "members", verify: "verification checks", founder: "founding members", photo: "member photos", grievance: "complaints", task: "tasks", event: "events", work: "work reports",
  volunteer: "volunteers", volunteerapp: "volunteer applications", skills: "skills forms", fact: "fact checks", post: "news", letter: "letters", committee: "Party Chart",
  org: "areas", research: "research", script: "scripts", message: "messages", video: "videos", appform: "application forms", appsubmission: "applications", settings: "website text", letterhead: "letterhead", members: "members",
};

/** A friendly check-in, in the language the member chose. */
const checkIn = (m: { name: string; language: string }) =>
  m.language === "te"
    ? `నమస్కారం ${m.name} గారు, ప్రజా విశ్వాస్ పార్టీ నుండి. ఎలా ఉన్నారు? మీ బాధ్యతలో పని ఎలా సాగుతోంది, మా నుండి ఏదైనా సహాయం కావాలా? మీరు చేసిన పనిని ఇక్కడ తెలియజేయవచ్చు: ${window.location.origin}/te/my-work`
    : `Namaste ${m.name}, this is Praja Vishwas Party. How are you? How is the work in your role going, and do you need any help from us? You can report the work you have done here: ${window.location.origin}/en/my-work`;

type Data = ReturnType<typeof useActivity>;
function useActivity(sp: URLSearchParams) {
  const pick = (k: string) => sp.get(k) || undefined;
  return useView("admin.activity", { tab: pick("tab"), q: pick("q"), level: pick("level"), duty: pick("duty"), district: pick("district"), page: pick("page") });
}

/** How actively each member, and each person in a post, works for the party. */
export default function Activity() {
  const [sp] = useSearchParams();
  const data = useActivity(sp);
  const tabs = [
    ["posts", "People in posts"], ["members", "All members"], ["confirm", `To confirm${data.waiting ? ` (${data.waiting})` : ""}`], ["record", "Record work"],
    ...(data.canManage ? [["staff", "Control room team"]] : []), ["rules", "What is expected"],
  ];
  return (
    <div className="pb-8">
      <AdminTitle title="Activity" />
      <PageHead
        title="Activity"
        sub="Days of confirmed party work. Several things done on one day count as one day. People in posts are compared with what their own post is expected to do, not with each other."
        actions={<Link href="/admin/activity?tab=record" className={cx(btn, primary)}><CalendarPlus className="size-4" />Record work</Link>}
      />
      <nav aria-label="Activity" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/admin/activity?tab=${k}`} aria-current={data.tab === k ? "page" : undefined} className={cx("whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium", data.tab === k ? "border-teal-800 text-teal-800" : "border-transparent text-muted hover:text-ink")}>{label}</Link>
        ))}
      </nav>
      {"posts" in data && <Posts data={data.posts} sp={sp} />}
      {"members" in data && <Members data={data.members} sp={sp} />}
      {"confirm" in data && <Confirm rows={data.confirm} />}
      {"events" in data && <Record key={sp.get("event") || ""} events={data.events} eventId={sp.get("event") || ""} />}
      {"staff" in data && <Staff rows={data.staff} />}
      {"rules" in data && <Rules rows={data.rules} canEdit={data.canManage} since={data.since} />}
    </div>
  );
}

type Part<K extends string> = Extract<Data, Record<K, unknown>>[K];

function Pager({ page, pages, total, sp }: { page: number; pages: number; total: number; sp: URLSearchParams }) {
  const to = (p: number) => {
    const next = new URLSearchParams(sp);
    next.set("page", String(p));
    return `/admin/activity?${next}`;
  };
  if (pages < 2) return null;
  return (
    <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[13px] text-muted">
      <span>{total} people · page {page} of {pages}</span>
      <span className="flex gap-2">
        {page > 1 && <Link href={to(page - 1)} className={cx(btn, secondary, "min-h-8 py-1")}>Previous</Link>}
        {page < pages && <Link href={to(page + 1)} className={cx(btn, secondary, "min-h-8 py-1")}>Next</Link>}
      </span>
    </div>
  );
}

function Posts({ data, sp }: { data: Part<"posts">; sp: URLSearchParams }) {
  const { stats, rows, unlinked } = data;
  const v = (k: string) => sp.get(k) || "";
  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="On track" value={stats.on_track} hint={`of ${stats.all} filled posts`} icon={<CircleCheck className="size-4" />} />
        <StatCard label="Some work" value={stats.some} hint="fewer days than expected" icon={<UserRound className="size-4" />} />
        <StatCard label="Quiet" value={stats.quiet} hint="nothing for this post in 30 days" icon={<CircleDashed className="size-4" />} />
        <StatCard label="Too early to say" value={stats.new} hint="less than 30 days to judge" icon={<Hourglass className="size-4" />} />
      </div>
      <Card
        title="Last 30 days"
        bodyClassName="p-0"
        actions={
          <Form key={sp.toString()} role="search" className="flex flex-wrap gap-2">
            <input type="hidden" name="tab" value="posts" />
            <input name="q" defaultValue={v("q")} placeholder="Name, post or area" aria-label="Search" className={input} />
            <select name="duty" defaultValue={v("duty")} aria-label="Kind of post" className={input}>
              <option value="">All kinds of post</option>
              {dutyKeys.map((k) => <option key={k} value={k}>{duties[k].name}</option>)}
            </select>
            <select name="level" defaultValue={v("level")} aria-label="Level" className={input}>
              <option value="">All levels</option>
              {(["on_track", "some", "quiet", "new"] as const).map((k) => <option key={k} value={k}>{levelLabels[k]}</option>)}
            </select>
            <button className={cx(btn, primary)}>Show</button>
          </Form>
        }
      >
        <div className="overflow-x-auto">
          <table className={table.table}>
            <thead className={table.head}><tr>{["Person", "Post", "Days for this post", "Level", "Last work", ""].map((h, i) => <th key={i} className={table.th}>{h}</th>)}</tr></thead>
            <tbody className={table.body}>
              {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">{stats.all ? "Nobody matches." : "No registered member is in a post yet. Put members in seats in the Party Chart, with their member number."}</td></tr>}
              {rows.map((r, i) => (
                <tr key={`${r.id}-${i}`} className={table.row}>
                  <td className={table.td}>
                    <Link href={`/admin/members/${r.id}`} className="font-semibold text-teal-800 hover:underline">{r.name}</Link>
                    <div className="text-[12px] text-muted">{r.memberNo} · {r.district}</div>
                  </td>
                  <td className={table.td}>
                    <span className="font-medium text-ink">{r.title}</span>
                    <Link href={r.href} className="block text-[12px] text-muted hover:underline">{r.body}</Link>
                  </td>
                  <td className={table.td}><DaysBar days={r.days} target={r.target} /></td>
                  <td className={table.td}><LevelBadge level={r.level} /></td>
                  <td className={cx(table.td, "whitespace-nowrap text-muted")}>{r.last ? fmtDay(r.last) : "—"}</td>
                  <td className={cx(table.td, "text-right")}>
                    {r.level !== "on_track" && <a href={whatsappShare(checkIn(r), `91${r.mobile}`)} target="_blank" rel="noopener noreferrer" className={cx(btn, secondary, "min-h-8 whitespace-nowrap px-3 py-1 text-xs")}><MessageCircle className="size-3.5" />Check in</a>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager {...data} sp={sp} />
      </Card>
      {unlinked.length > 0 && (
        <Card title={`In a post without a member number (${unlinked.length})`} className="mt-6">
          <p className="mb-3 text-sm text-muted">These names were typed into a seat, so their work cannot be counted. Ask them to join, then put their member number in the seat.</p>
          <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {unlinked.map((p, i) => <li key={i}><span className="font-medium">{p.name}</span> · <Link href={p.href} className="text-teal-700 hover:underline">{p.title}, {p.body}</Link></li>)}
          </ul>
        </Card>
      )}
    </>
  );
}

function Members({ data, sp }: { data: Part<"members">; sp: URLSearchParams }) {
  const { stats, rows, districts } = data;
  const v = (k: string) => sp.get(k) || "";
  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Active" value={stats.active} hint={`of ${stats.all} people, in the last 30 days`} icon={<CircleCheck className="size-4" />} />
        <StatCard label="Active earlier" value={stats.earlier} hint="31 to 90 days ago" icon={<UserRound className="size-4" />} />
        <StatCard label="Quiet" value={stats.quiet} hint="nothing recorded in 90 days" icon={<CircleDashed className="size-4" />} />
        <StatCard label="Too early to say" value={stats.new} hint="less than 30 days to judge" icon={<Hourglass className="size-4" />} />
      </div>
      <Card
        title="Most days of work first"
        bodyClassName="p-0"
        actions={
          <Form key={sp.toString()} role="search" className="flex flex-wrap gap-2">
            <input type="hidden" name="tab" value="members" />
            <input name="q" defaultValue={v("q")} placeholder="Name, member no. or village" aria-label="Search" className={input} />
            <select name="district" defaultValue={v("district")} aria-label="District" className={input}>
              <option value="">All districts</option>
              {districts.map((d) => <option key={d}>{d}</option>)}
            </select>
            <select name="level" defaultValue={v("level")} aria-label="Level" className={input}>
              <option value="">All levels</option>
              {(["active", "earlier", "quiet", "new"] as const).map((k) => <option key={k} value={k}>{levelLabels[k]}</option>)}
            </select>
            <button className={cx(btn, primary)}>Show</button>
          </Form>
        }
      >
        <div className="overflow-x-auto">
          <table className={table.table}>
            <thead className={table.head}><tr>{["Person", "Area", "30 days", "90 days", "Work in 90 days", "Level", "Last work"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr></thead>
            <tbody className={table.body}>
              {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted">Nobody matches.</td></tr>}
              {rows.map((r) => (
                <tr key={r.id} className={table.row}>
                  <td className={table.td}>
                    <Link href={`/admin/members/${r.id}`} className="font-semibold text-teal-800 hover:underline">{r.name}</Link>
                    <div className="text-[12px] text-muted">{r.memberNo}{r.volunteer && " · volunteer"}{r.status !== "verified" && " · not verified yet"}</div>
                  </td>
                  <td className={table.td}>{r.district}</td>
                  <td className={cx(table.td, "font-semibold tabular-nums")}>{r.days30}</td>
                  <td className={cx(table.td, "tabular-nums")}>{r.days90}</td>
                  <td className={cx(table.td, "min-w-56 text-[13px] text-muted")}>{r.kinds.length ? r.kinds.map(([k, n]) => `${workLabel(k)}${n > 1 ? ` ×${n}` : ""}`).join("; ") : "—"}</td>
                  <td className={table.td}><LevelBadge level={r.level} /></td>
                  <td className={cx(table.td, "whitespace-nowrap text-muted")}>{r.last ? fmtDay(r.last) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager {...data} sp={sp} />
      </Card>
    </>
  );
}

function Confirm({ rows }: { rows: Part<"confirm"> }) {
  return (
    <Card title="Work reported by members">
      <p className="mb-4 text-sm text-muted">Nothing counts until you confirm it. If you are not sure, call the member or someone who was there. The member sees the reason when a report is not counted.</p>
      {rows.length === 0 && <p className="py-6 text-center text-muted">Nothing is waiting.</p>}
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
            <div className="min-w-60 flex-1 text-sm">
              <p className="font-semibold text-ink">{workKinds[r.kind].en} · {fmtDay(r.date)}</p>
              {(r.place || r.note) && <p className="mt-1 break-words text-ink">{[r.place, r.note].filter(Boolean).join(" · ")}</p>}
              <p className="mt-1 text-[13px] text-muted">
                <Link href={`/admin/members/${r.member.id}`} className="font-medium text-teal-800 hover:underline">{r.member.name}</Link> · {r.member.memberNo} · {r.member.district} · {r.member.mobile} · sent {fmtDate(r.sentAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <form action={decideWork}>
                <input type="hidden" name="id" value={r.id} />
                <button name="status" value="confirmed" className={cx(btn, primary)}>Confirm</button>
              </form>
              <form action={decideWork} className="flex gap-2">
                <input type="hidden" name="id" value={r.id} />
                <input name="reason" required maxLength={200} placeholder="Reason" aria-label="Reason for not counting" className={cx(input, "w-40")} />
                <button name="status" value="declined" className={cx(btn, secondary)}>Do not count</button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const indiaDay = (iso?: string) => new Date((iso ? new Date(iso) : new Date()).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);

function Record({ events, eventId }: { events: Part<"events">; eventId: string }) {
  const [state, action, pending] = useActionState(recordWork, null);
  const [picked, setPicked] = useState(events.some((e) => e.id === eventId) ? eventId : "");
  const event = events.find((e) => e.id === picked);
  return (
    <Card title="Record work for one person or many" className="max-w-3xl">
      {state?.error && <p role="alert" className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}
      {state && !state.error && (
        <div role="status" className="mb-4 rounded-md bg-teal-50 px-4 py-3 text-sm text-teal-900">
          <p className="font-semibold">Recorded for {state.recorded} {state.recorded === 1 ? "person" : "people"}.</p>
          {!!state.already && <p>{state.already} already had this work on that day.</p>}
          {!!state.missing?.length && <p className="break-words">Not found among the members you can record for: {state.missing.join(", ")}</p>}
        </div>
      )}
      <form action={action} className="space-y-4 text-sm">
        <label className="block font-medium">
          Event
          <select name="eventId" value={picked} onChange={(e) => setPicked(e.target.value)} className={cx(input, "mt-1 w-full font-normal")}>
            <option value="">Not an event in the list</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.title} · {fmtDay(indiaDay(e.startsAt))}</option>)}
          </select>
        </label>
        <label className="block font-medium">
          Who
          <textarea name="people" required rows={6} placeholder={"PVP-AP-000012\nPVP-AP-000034\n98xxxxxxxx"} className={cx(input, "mt-1 w-full font-normal")} />
          <span className="mt-1 block text-[13px] font-normal text-muted">Member numbers or mobile numbers, one on each line. For a meeting, copy them from the attendance sheet.</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-medium">
            Work
            <select name="kind" defaultValue="meeting" className={cx(input, "mt-1 w-full font-normal")}>
              {Object.entries(workKinds).map(([k, x]) => <option key={k} value={k}>{x.en}</option>)}
            </select>
          </label>
          <label className="block font-medium">
            Day
            <input key={picked} type="date" name="date" required max={indiaDay()} defaultValue={indiaDay(event?.startsAt)} className={cx(input, "mt-1 w-full font-normal")} />
          </label>
          <label className="block font-medium">Where<input key={picked} name="place" maxLength={120} defaultValue={event?.venue} className={cx(input, "mt-1 w-full font-normal")} /></label>
          <label className="block font-medium">Note<input name="note" maxLength={500} className={cx(input, "mt-1 w-full font-normal")} /></label>
        </div>
        <button disabled={pending} className={cx(btn, primary)}>{pending ? "Saving…" : "Record"}</button>
      </form>
    </Card>
  );
}

function LinkMember({ id, memberNo }: { id: string; memberNo?: string }) {
  const [state, action, pending] = useActionState(linkStaffMember, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input key={memberNo} name="memberNo" defaultValue={memberNo} placeholder="Member number" aria-label="Member number" className={cx(input, "min-h-8 w-40 py-1")} />
      <button disabled={pending} className={cx(btn, secondary, "min-h-8 py-1")}>Save</button>
      {state?.error && <span role="alert" className="w-full text-[13px] text-red-700">{state.error}</span>}
    </form>
  );
}

function Staff({ rows }: { rows: Part<"staff"> }) {
  return (
    <Card title="Control room team, last 30 days" bodyClassName="p-0">
      <p className="border-b border-line px-5 py-3 text-sm text-muted">Days with real work, from the audit log. Signing in and only looking at pages do not count, and team chat is never used. Add a person's member number to count these days as their party work too.</p>
      <div className="overflow-x-auto">
        <table className={table.table}>
          <thead className={table.head}><tr>{["Person", "Area", "Days worked", "Worked on", "Last sign-in", "Member record"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr></thead>
          <tbody className={table.body}>
            {rows.map((a) => (
              <tr key={a.id} className={table.row}>
                <td className={table.td}><span className="font-semibold">{a.name}</span><div className="text-[12px] text-muted">{a.role}</div></td>
                <td className={table.td}>{a.area}</td>
                <td className={cx(table.td, "font-semibold tabular-nums")}>{a.days}</td>
                <td className={cx(table.td, "min-w-56 text-[13px] text-muted")}>{a.areas.slice(0, 5).map(([k, n]) => `${areaNames[k] || k} ${n}`).join(", ") || "—"}</td>
                <td className={cx(table.td, "whitespace-nowrap text-muted")}>{a.lastSignIn ? fmtDate(a.lastSignIn) : "—"}</td>
                <td className={table.td}><LinkMember id={a.id} memberNo={a.member?.memberNo} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Rules({ rows, canEdit, since }: { rows: Part<"rules">; canEdit: boolean; since?: string }) {
  return (
    <div className="space-y-6">
      <Card title="What each kind of post is expected to do" bodyClassName="p-0">
        <form action={saveWorkDays}>
          <div className="overflow-x-auto">
            <table className={table.table}>
              <thead className={table.head}><tr>{["Post", "Work that counts for it", "Days in 30 days"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr></thead>
              <tbody className={table.body}>
                {rows.map((r) => (
                  <tr key={r.key} className="align-top">
                    <td className={cx(table.td, "min-w-52")}><span className="font-semibold">{r.name}</span><div className="text-[12px] text-muted">{r.who}</div></td>
                    <td className={cx(table.td, "min-w-72 text-[13px]")}>{r.kinds.map((k) => workKinds[k].en).join("; ")}</td>
                    <td className={cx(table.td, "whitespace-nowrap")}>
                      {canEdit ? <input key={r.days} type="number" name={r.key} min={1} max={30} required defaultValue={r.days} aria-label={`Days for ${r.name}`} className={cx(input, "w-20")} /> : <span className="font-semibold">{r.days}</span>}
                      {r.days !== r.suggested && <span className="ml-2 text-[12px] text-muted">suggested {r.suggested}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {canEdit && <div className="border-t border-line px-5 py-4"><button className={cx(btn, primary)}>Save days</button></div>}
        </form>
      </Card>
      <Card title="How it is counted">
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li>The number is days, not entries. Five things done on one day are one day of work.</li>
          <li>For every post, these also count: a verified new member through the person's link, a finished volunteer task, a day of work in the control room, and "other party work" that a coordinator confirmed.</li>
          <li>A report from a member counts only after a coordinator confirms it. Nobody can confirm or record their own work once their account is linked to their member record.</li>
          <li>People without a post have no target. They are shown as active if they did anything in 30 days.</li>
          <li>Nobody is called quiet in their first 30 days{since ? `, or in the first 30 days after counting began (${fmtDate(since)})` : ""}.</li>
          <li>Money and signing in are never counted. What people write in team chat is never used.</li>
          <li>"Quiet" means nothing was recorded. Call before you decide anything: the person may be ill, or may not have reported their work.</li>
        </ul>
      </Card>
    </div>
  );
}
