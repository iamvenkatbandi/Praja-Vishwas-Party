import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { proField, proHead, proTypes } from "@/lib/professionals";
import { can } from "@/lib/roles";
import { passWings } from "@/lib/wing-pass";
import { wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { DayPill, Pill } from "./legalParts";
import { WingTabs, placeOf } from "./wingParts";
import { Badge, Card, PageHead, btn, cx, primary } from "./ui";

/* Pieces shared by the Professionals' Wing pages. */

export const PROS = "/admin/professionals-wing";
export type ProRow = ViewData<"admin.prodesk">["cases"][number];

function ProTabs() {
  const { me: u } = useView("admin.panel");
  const work = can.professionals(u);
  const field = work && proField(u);
  const tabs = [
    { href: PROS, label: "Today", show: work || can.professionalsNumbers(u) },
    { href: `${PROS}/questions`, label: "Questions", show: work },
    { href: `${PROS}/service-days`, label: "Service Days", show: field },
    { href: `${PROS}/experts`, label: "Experts", show: work },
    { href: `${PROS}/council-voters`, label: "Council voters", show: field },
    { href: `${PROS}/teams`, label: "Teams", show: field },
    { href: `${PROS}/report`, label: "Monthly report", show: work && proHead(u) },
    { href: `${PROS}/map`, label: "Team map", show: can.seeOrg(u) },
  ];
  return <WingTabs label="Professionals Wing" home={PROS} tabs={tabs} />;
}

export function ProHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <AdminTitle title={title === "Professionals Wing" ? title : `${eyebrow ?? title} | Professionals Wing`} />
      <PageHead title={title} sub={sub} actions={actions} eyebrow={eyebrow} />
      <ProTabs />
    </>
  );
}

export const ProNotOn = () => (
  <Card title="Not switched on yet"><p className="text-sm">The private tables must accept this wing first. Run <code>supabase/migrations/013_pvp_wings_more.sql</code> once in the Supabase SQL editor, then open this page again. The team map works already.</p></Card>
);

export const NewQuestion = () => <Link href={`${PROS}/new`} className={cx(btn, primary)}><Plus className="size-4" /> New question</Link>;

/** What a question is about, where, and who has it. */
export const aboutPro = (c: ProRow) => [proTypes[c.type], c.asked && `asked by the ${passWings[c.asked].name}`, placeOf(c), c.holder, c.ticketNo].filter(Boolean).join(" · ");

/** A question in the list. */
export function ProRowItem({ c, today }: { c: ProRow; today: string }) {
  return (
    <li>
      <Link href={`${PROS}/questions/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.title}
          <span className="block text-[13px] font-normal text-muted">{aboutPro(c)}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.status !== "closed" && c.nextDate && <span className="text-right text-[13px] text-muted">{c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        {c.status !== "closed" && c.answered ? <Pill tone="gold">Answer to tell</Pill> : <Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} />}
      </Link>
    </li>
  );
}
