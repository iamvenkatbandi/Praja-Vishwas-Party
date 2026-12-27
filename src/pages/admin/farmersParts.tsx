import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { farmFamily, farmField, farmHead, farmTypes } from "@/lib/farmers";
import { can } from "@/lib/roles";
import { wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { DayPill, Pill } from "./legalParts";
import { WingTabs, placeOf } from "./wingParts";
import { Badge, PageHead, btn, cx, primary } from "./ui";

/* Pieces shared by the Farmers' Wing pages. */

export const FARMERS = "/admin/farmers-wing";
export type FarmRow = ViewData<"admin.farmersdesk">["cases"][number];

function FarmersTabs() {
  const { me: u } = useView("admin.panel");
  const calls = can.farmers(u) && u.role !== "farmers_family";
  const field = can.farmers(u) && farmField(u);
  const tabs = [
    { href: FARMERS, label: "Today", show: can.farmers(u) || can.farmersNumbers(u) },
    { href: `${FARMERS}/calls`, label: "Help calls", show: calls },
    { href: `${FARMERS}/damage`, label: "Crop damage", show: calls },
    { href: `${FARMERS}/family`, label: "Family support", show: can.farmers(u) && farmFamily(u) },
    { href: `${FARMERS}/centres`, label: "Buying centres", show: field },
    { href: `${FARMERS}/meetings`, label: "Village meetings", show: field },
    { href: `${FARMERS}/teams`, label: "Teams", show: field },
    { href: `${FARMERS}/report`, label: "Monthly report", show: can.farmers(u) && farmHead(u) },
    { href: `${FARMERS}/map`, label: "Team map", show: can.seeOrg(u) },
  ];
  return <WingTabs label="Farmers Wing" home={FARMERS} tabs={tabs} />;
}

export function FarmersHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <AdminTitle title={title === "Farmers Wing" ? title : `${eyebrow ?? title} | Farmers Wing`} />
      <PageHead title={title} sub={sub} actions={actions} eyebrow={eyebrow} />
      <FarmersTabs />
    </>
  );
}

export const NewCall = ({ type }: { type?: string }) => (
  <Link href={`${FARMERS}/new${type ? `?type=${type}` : ""}`} className={cx(btn, primary)}><Plus className="size-4" /> {type === "damage" ? "New crop damage" : type === "family" ? "New family record" : "New help call"}</Link>
);

export function FarmRowItem({ c, today }: { c: FarmRow; today: string }) {
  return (
    <li>
      <Link href={`${FARMERS}/problems/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.title}
          <span className="block text-[13px] font-normal text-muted">{[farmTypes[c.type], placeOf(c), c.holder, c.ticketNo].filter(Boolean).join(" · ")}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.status !== "closed" && c.nextDate && <span className="text-right text-[13px] text-muted">{c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        {c.status !== "closed" && c.answered ? <Pill tone="gold">Answer to tell</Pill> : <Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} />}
      </Link>
    </li>
  );
}
