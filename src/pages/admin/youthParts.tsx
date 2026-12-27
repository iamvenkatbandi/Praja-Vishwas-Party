import type { ReactNode } from "react";
import { Lock, Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import { youthField, youthHead, youthOffice, youthTypes } from "@/lib/youth";
import { wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { DayPill, Pill } from "./legalParts";
import { WingTabs, placeOf } from "./wingParts";
import { Badge, PageHead, btn, cx, primary } from "./ui";

/* Pieces shared by the Youth Wing pages. */

export const YOUTH = "/admin/youth-wing";
export type YouthRow = ViewData<"admin.youthdesk">["cases"][number];

function YouthTabs() {
  const { me: u } = useView("admin.panel");
  const work = can.youth(u);
  const tabs = [
    { href: YOUTH, label: "Today", show: work || can.youthNumbers(u) },
    { href: `${YOUTH}/calls`, label: "Help calls", show: work },
    { href: `${YOUTH}/jobs`, label: "Jobs", show: work && youthOffice(u) },
    { href: `${YOUTH}/agents`, label: "Job agents", show: work && youthOffice(u) },
    { href: `${YOUTH}/blood-and-relief`, label: "Blood and relief", show: work && youthOffice(u) },
    { href: `${YOUTH}/teams`, label: "Teams", show: work && youthField(u) },
    { href: `${YOUTH}/report`, label: "Monthly report", show: work && youthHead(u) },
    { href: `${YOUTH}/map`, label: "Team map", show: can.seeOrg(u) },
  ];
  return <WingTabs label="Youth Wing" home={YOUTH} tabs={tabs} />;
}

export function YouthHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <AdminTitle title={title === "Youth Wing" ? title : `${eyebrow ?? title} | Youth Wing`} />
      <PageHead title={title} sub={sub} actions={actions} eyebrow={eyebrow} />
      <YouthTabs />
    </>
  );
}

export const NewYouthCall = () => <Link href={`${YOUTH}/new`} className={cx(btn, primary)}><Plus className="size-4" /> New help call</Link>;

/** A problem in a list. A private one shows only its number. */
export function YouthRowItem({ c, today }: { c: YouthRow; today: string }) {
  return (
    <li>
      <Link href={`${YOUTH}/problems/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.closed ? <span className="inline-flex items-center gap-1.5"><Lock className="size-3.5" /> Private record</span> : c.title}
          {!c.closed && <span className="block text-[13px] font-normal text-muted">{[youthTypes[c.type], placeOf(c), c.holder, c.ticketNo].filter(Boolean).join(" · ")}</span>}
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.status !== "closed" && c.nextDate && <span className="text-right text-[13px] text-muted">{!c.closed && c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        {c.status !== "closed" && c.answered ? <Pill tone="gold">Answer to tell</Pill> : <Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} />}
      </Link>
    </li>
  );
}
