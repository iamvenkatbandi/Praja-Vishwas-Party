import type { ReactNode } from "react";
import { Lock, Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { can } from "@/lib/roles";
import { womenField, womenHead, womenSafety, womenTypes, type WomenType } from "@/lib/women";
import { wingStatus, type WingState } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { DayPill, Pill } from "./legalParts";
import { WingTabs, placeOf } from "./wingParts";
import { Badge, Card, PageHead, btn, cx, primary } from "./ui";

/* Pieces shared by the Women's Wing pages. */

export const WOMEN = "/admin/womens-wing";
export type WomenRow = ViewData<"admin.womendesk">["cases"][number];
export const stateNames = (list: WingState[]) => list.map((x) => states[x].en).join(" and ");

function WomenTabs() {
  const { me: u } = useView("admin.panel");
  const work = can.women(u);
  const field = work && womenField(u);
  const tabs = [
    { href: WOMEN, label: "Today", show: work || can.womenNumbers(u) },
    { href: `${WOMEN}/calls`, label: "Help calls", show: work && u.role !== "women_safety" },
    { href: `${WOMEN}/private`, label: "Private help", show: work && womenSafety(u) },
    { href: `${WOMEN}/meetings`, label: "Meetings", show: field },
    { href: `${WOMEN}/leaders`, label: "Women leaders", show: field },
    { href: `${WOMEN}/teams`, label: "Teams", show: field },
    { href: `${WOMEN}/report`, label: "Monthly report", show: work && womenHead(u) },
    { href: `${WOMEN}/map`, label: "Team map", show: can.seeOrg(u) },
  ];
  return <WingTabs label="Women's Wing" home={WOMEN} tabs={tabs} />;
}

export function WomenHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <AdminTitle title={title === "Women's Wing" ? title : `${eyebrow ?? title} | Women's Wing`} />
      <PageHead title={title} sub={sub} actions={actions} eyebrow={eyebrow} />
      <WomenTabs />
    </>
  );
}

export const WomenNotOn = () => (
  <Card title="Not switched on yet"><p className="text-sm">The private tables must accept this wing first. Run <code>supabase/migrations/013_pvp_wings_more.sql</code> once in the Supabase SQL editor, then open this page again. The team map works already.</p></Card>
);

export const NewWomenCall = ({ closed }: { closed?: boolean }) => (
  <Link href={`${WOMEN}/new${closed ? "?type=private" : ""}`} className={cx(btn, primary)}><Plus className="size-4" /> {closed ? "New private record" : "New help call"}</Link>
);

export const Tel = ({ n, children }: { n: string; children?: ReactNode }) => <a href={`tel:${n}`} className="font-bold underline">{children ?? n}</a>;
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{children}</a>;

/** The official help comes first. The wing never replaces the police, a doctor or a court. */
export function OfficialHelp({ type }: { type?: WomenType }) {
  return (
    <div className="space-y-2 rounded-md bg-red-50 px-4 py-3 text-sm text-red-900">
      <p><b>In danger now:</b> police and ambulance <Tel n="112" />. A woman in danger is not a record: call first, write later.</p>
      <p><b>Women&rsquo;s helpline:</b> <Tel n="181" />, <Out href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2298273">free, day and night</Out>. The One Stop Centre (Sakhi) of the district helps with a doctor, the police, a lawyer and a safe place to stay. 181 connects her.</p>
      {type === "harassment" && <p><b>At work:</b> she can give a written complaint to the Internal Committee of the office, or to the Local Committee of the district for a small workplace, within 3 months. She decides.</p>}
      {type === "online" && <p><b>Online:</b> <Tel n="1930" /> or <Out href="https://cybercrime.gov.in">cybercrime.gov.in</Out>. She keeps the messages and pictures as proof on her own phone. Never ask her to send them.</p>}
      <p><b>A girl below 18:</b> write nothing here. Call <Tel n="112" /> or the child helpline <Tel n="1098" /> now. When a child was sexually harmed, the law makes everybody who learns of it report it, and <Out href="https://indialegallive.com/constitutional-law-news/courts-news/school-officials-cannot-conduct-own-inquiry-before-reporting-child-sexual-abuse-under-pocso-supreme-court/">checking privately first is no excuse</Out>.</p>
    </div>
  );
}

/** A problem in a list. A private one shows only its number and what is due. */
export function WomenRowItem({ c, today }: { c: WomenRow; today: string }) {
  return (
    <li>
      <Link href={`${WOMEN}/problems/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.closed ? <span className="inline-flex items-center gap-1.5"><Lock className="size-3.5" /> Private help</span> : c.title}
          {!c.closed && <span className="block text-[13px] font-normal text-muted">{[womenTypes[c.type], placeOf(c), c.people > 1 && `${c.people} women`, c.holder, c.ticketNo].filter(Boolean).join(" · ")}</span>}
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.status !== "closed" && c.nextDate && <span className="text-right text-[13px] text-muted">{!c.closed && c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        {c.status !== "closed" && c.answered && !c.closed ? <Pill tone="gold">Answer to tell</Pill> : <Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} />}
      </Link>
    </li>
  );
}
