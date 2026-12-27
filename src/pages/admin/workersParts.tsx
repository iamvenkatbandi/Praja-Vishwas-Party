import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { can } from "@/lib/roles";
import { workerTypes, workersField, workersHead, type WorkerType } from "@/lib/workers";
import { wingStatus, type WingState } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { DayPill, Pill } from "./legalParts";
import { WingTabs, placeOf } from "./wingParts";
import { Badge, Card, PageHead, btn, cx, primary } from "./ui";

/* Pieces shared by the Workers' Wing pages. */

export const WORKERS = "/admin/workers-wing";
export type WorkerRow = ViewData<"admin.workersdesk">["cases"][number];
export const stateNames = (list: WingState[]) => list.map((x) => states[x].en).join(" and ");

function WorkersTabs() {
  const { me: u } = useView("admin.panel");
  const work = can.workers(u);
  const field = work && workersField(u);
  const tabs = [
    { href: WORKERS, label: "Today", show: work || can.workersNumbers(u) },
    { href: `${WORKERS}/calls`, label: "Help calls", show: work },
    { href: `${WORKERS}/accidents`, label: "Accidents", show: work },
    { href: `${WORKERS}/camps`, label: "Card camps", show: field },
    { href: `${WORKERS}/groups`, label: "Work groups", show: field },
    { href: `${WORKERS}/teams`, label: "Teams", show: field },
    { href: `${WORKERS}/report`, label: "Monthly report", show: work && workersHead(u) },
    { href: `${WORKERS}/map`, label: "Team map", show: can.seeOrg(u) },
  ];
  return <WingTabs label="Workers' Wing" home={WORKERS} tabs={tabs} />;
}

export function WorkersHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <AdminTitle title={title === "Workers' Wing" ? title : `${eyebrow ?? title} | Workers' Wing`} />
      <PageHead title={title} sub={sub} actions={actions} eyebrow={eyebrow} />
      <WorkersTabs />
    </>
  );
}

export const WorkersNotOn = () => (
  <Card title="Not switched on yet"><p className="text-sm">The private tables must accept this wing first. Run <code>supabase/migrations/013_pvp_wings_more.sql</code> once in the Supabase SQL editor, then open this page again. The team map works already.</p></Card>
);

export const NewWorkerCall = ({ accident }: { accident?: boolean }) => (
  <Link href={`${WORKERS}/new${accident ? "?type=accident" : ""}`} className={cx(btn, primary)}><Plus className="size-4" /> {accident ? "New accident" : "New help call"}</Link>
);

const Tel = ({ n, children }: { n: string; children?: ReactNode }) => <a href={`tel:${n.replaceAll(" ", "")}`} className="font-bold underline">{children ?? n}</a>;
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{children}</a>;

const PAY_RULES = "https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf";
const legalAid = <>Government legal aid is free: <Tel n="15100" />.</>;
const steps = <>First write down the days worked and the amount due. Then speak to the employer politely, only if the workers agree. Then go to the labour office with them. {legalAid}</>;
const help: Record<WorkerType, ReactNode> = {
  accident: (
    <>
      <p><b>Somebody is hurt now:</b> ambulance <Tel n="108" />, police and ambulance <Tel n="112" />. Call first, write later.</p>
      <p><b>On the road:</b> the government&rsquo;s cashless treatment covers up to &#8377;1.5 lakh for 7 days. <Out href="https://pib.gov.in/PressReleasePage.aspx?PRID=2228172">Call 112 for the nearest hospital in it</Out>.</p>
      <p><b>The claim:</b> ask first if the worker has ESI, because then ESI pays and not the employer. A claim on the employer must be made <Out href="https://www.advocatekhoj.com/library/bareacts/codeonsocialsecurity/82.php">within 2 years</Out>. Registered building workers can also ask their welfare board. The government decides the claim: never promise an amount. {legalAid}</p>
    </>
  ),
  pay: <><p><b>The rule:</b> monthly pay is due by the 7th of the next month, and when a job ends all pay is due within 2 working days. If a contractor does not pay, the main company must. A claim can be made <Out href={PAY_RULES}>within 3 years</Out>.</p><p>{steps}</p></>,
  removal: <><p><b>The rule:</b> when a job ends, all pay is due <Out href={PAY_RULES}>within 2 working days</Out>. Keep the letter, the pay slips and the messages.</p><p>{steps}</p></>,
  papers: <p>The worker looks up their own PF and ESI record first, and never gives anybody the password or the code. Pay slips and the attendance are proof of the work. Then go to the PF or ESI office with them. {legalAid}</p>,
  gig: <><p>Keep pictures of the app: the pay, the trips and the message that stopped the account. Complain in the app first, and note the complaint number.</p><p><b>Telangana:</b> new rules ask the company for <Out href="https://tgnns.com/telangana-platform-based-gig-workers-rules-2026-registrationbenefits-rights/">7 days&rsquo; written notice before it removes a worker</Out>. The state&rsquo;s board for gig workers <Out href="https://dailypioneer.com/india/telangana-gig-workers-welfare-scheme-implementation-delay">was not working yet in December 2026</Out>, so ask the labour office first.</p></>,
  away: <p><b>In danger or kept by force:</b> police <Tel n="112" />. <b>Worker abroad:</b> the Foreign Ministry&rsquo;s helpline for workers is <Tel n="1800 11 3090" />, day and night. In another state, the labour office of that district helps. {legalAid}</p>,
  card: <p><b>e-Shram card:</b> <Tel n="14434" />, for workers from 16 years without PF or ESI. <b>Building worker card:</b> the labour office of the district, for ages 18 to 59 with 90 days of building work in the last year. Ask the office for the last date of each benefit. Nobody pays an agent for a card.</p>,
  unsafe: <p><b>Danger now:</b> stop the work and move away. Police and ambulance <Tel n="112" />. Then the labour office can be asked to inspect the place. Do not write who complained to anybody outside the wing.</p>,
  other: <p>Pension, ration, roads and water go to the Grievance desk. Pay of farm workers goes to the Farmers&rsquo; Wing. {legalAid}</p>,
};

/** The official help comes first. The wing is not a union, and never replaces the police, a doctor or an office. */
export const OfficialHelp = ({ type }: { type: WorkerType }) => (
  <div className={cx("space-y-2 rounded-md px-4 py-3 text-sm", type === "accident" ? "bg-red-50 text-red-900" : "bg-gold-50")}>
    {help[type]}
    <p><b>Children made to work:</b> call <Tel n="1098" />, and write no name. <b>A woman troubled at work:</b> her problem goes to the Women&rsquo;s Wing, <Tel n="181" />.</p>
  </div>
);

export function WorkerRowItem({ c, today }: { c: WorkerRow; today: string }) {
  return (
    <li>
      <Link href={`${WORKERS}/problems/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.title}
          <span className="block text-[13px] font-normal text-muted">{[workerTypes[c.type], c.died && "Worker died", placeOf(c), c.people > 1 && `${c.people} workers`, c.holder, c.ticketNo].filter(Boolean).join(" · ")}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.status !== "closed" && c.nextDate && <span className="text-right text-[13px] text-muted">{c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        {c.status !== "closed" && c.answered ? <Pill tone="gold">Answer to tell</Pill> : <Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} />}
      </Link>
    </li>
  );
}
