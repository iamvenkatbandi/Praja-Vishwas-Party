import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { can } from "@/lib/roles";
import { traderTypes, tradersField, tradersHead, type TraderList, type TraderType } from "@/lib/traders";
import { wingStatus, type WingState } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { fmtDay } from "./deskWords";
import { DayPill, Pill } from "./legalParts";
import { WingTabs, placeOf } from "./wingParts";
import { Badge, Card, PageHead, btn, cx, primary } from "./ui";

/* Pieces shared by the Traders' Wing pages. */

export const TRADERS = "/admin/traders-wing";
export const TITLE = "Traders and Small Business Wing";
export type TraderRow = ViewData<"admin.tradersdesk">["cases"][number];
export const stateNames = (list: WingState[]) => list.map((x) => states[x].en).join(" and ");

function TradersTabs() {
  const { me: u } = useView("admin.panel");
  const work = can.traders(u);
  const field = work && tradersField(u);
  const tabs = [
    { href: TRADERS, label: "Today", show: work || can.tradersNumbers(u) },
    { href: `${TRADERS}/calls`, label: "Help calls", show: work },
    { href: `${TRADERS}/losses`, label: "Loss and fraud", show: work },
    { href: `${TRADERS}/papers`, label: "Papers and loans", show: work },
    { href: `${TRADERS}/groups`, label: "Market groups", show: field },
    { href: `${TRADERS}/teams`, label: "Teams", show: field },
    { href: `${TRADERS}/report`, label: "Monthly report", show: work && tradersHead(u) },
    { href: `${TRADERS}/money`, label: "Only for you", show: u.role === "founder" },
    { href: `${TRADERS}/map`, label: "Team map", show: can.seeOrg(u) },
  ];
  return <WingTabs label="Traders' Wing" home={TRADERS} tabs={tabs} />;
}

export function TradersHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <AdminTitle title={title === TITLE ? title : `${eyebrow ?? title} | Traders' Wing`} />
      <PageHead title={title} sub={sub} actions={actions} eyebrow={eyebrow} />
      <TradersTabs />
    </>
  );
}

export const TradersNotOn = () => (
  <Card title="Not switched on yet"><p className="text-sm">The private tables must accept this wing first. Run <code>supabase/migrations/013_pvp_wings_more.sql</code> once in the Supabase SQL editor, then open this page again. The team map works already.</p></Card>
);

const newWords: Record<TraderList, { type: string; label: string }> = { calls: { type: "", label: "New help call" }, losses: { type: "fraud", label: "New loss or fraud" }, papers: { type: "licence", label: "New paper or loan file" } };
export const NewTraderCall = ({ list = "calls" }: { list?: TraderList }) => (
  <Link href={`${TRADERS}/new${newWords[list].type && `?type=${newWords[list].type}`}`} className={cx(btn, primary)}><Plus className="size-4" /> {newWords[list].label}</Link>
);
export const listLinks: Record<TraderList, string> = { calls: `${TRADERS}/calls`, losses: `${TRADERS}/losses`, papers: `${TRADERS}/papers` };

const Tel = ({ n, children }: { n: string; children?: ReactNode }) => <a href={`tel:${n.replaceAll(" ", "")}`} className="font-bold underline">{children ?? n}</a>;
const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{children}</a>;

const legalAid = <>Government legal aid is free: <Tel n="15100" />.</>;
const help: Record<TraderType, ReactNode> = {
  fraud: (
    <>
      <p><b>First, before we write anything:</b> the owner calls <Tel n="1930" /> now, then the bank&rsquo;s own number from the card or passbook. The website is <Out href="https://cybercrime.gov.in">cybercrime.gov.in</Out>. Every hour counts.</p>
      <p><b>The rule:</b> for payments from 1 January 2027, a person or a sole owner who loses up to &#8377;50,000 can get 85% of it back, at most &#8377;25,000, once in a lifetime. The bank and 1930 must both be told <Out href="https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13543">within 5 days</Out>, and the bank must decide within 45 days. The bank decides who gets it: never promise an amount.</p>
      <p>Nobody shares a PIN, a password or a code, also not with us. Anybody who asks for a fee to bring the money back is a second fraud.</p>
    </>
  ),
  loss: (
    <>
      <p><b>Fire now:</b> <Tel n="101" />. <b>Any danger:</b> <Tel n="112" />. People first, goods later.</p>
      <p><b>If the shop is insured:</b> the owner tells the insurance company today, takes photos before cleaning up, and throws nothing away until the company has looked at it.</p>
      <p><b>If the company says no, or nothing for 30 days:</b> a sole owner or a very small business can complain for free to the <Out href="https://cioins.co.in/Procedure/Index">Insurance Ombudsman</Out> within 1 year of the refusal, for claims up to &#8377;50 lakh. {legalAid}</p>
    </>
  ),
  vendor: (
    <>
      <p><b>The rule:</b> a vendor with a vending certificate gets <Out href="https://www.advocatekhoj.com/library/bareacts/streetvendors/18.php">30 days&rsquo; notice</Out> before being moved from that place. If goods are taken, the vendor gets a signed list. After the vendor asks for them, food that spoils comes back <Out href="https://www.advocatekhoj.com/library/bareacts/streetvendors/19.php">the same day, other goods within 2 working days</Out>.</p>
      <p>Ask for the written notice, take photos, and check the certificate. Then the district asks the municipality for time and another place. If the law was not followed, ask the Legal Wing. No argument and no crowd at the place. {legalAid}</p>
    </>
  ),
  late: (
    <>
      <p>Collect the order, the bill and the proof of delivery. Then one polite letter with the amount and a date.</p>
      <p><b>A maker or a service business with Udyam:</b> payment is due in at most 45 days. After that a claim can be made on the <Out href="https://yourstory.com/2026/09/msme-odr-portal-small-businesses-recover-delayed-payments">government&rsquo;s MSME ODR portal</Out>. <b>Shops and wholesalers:</b> Udyam counts for them <Out href="https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=84">only for bank loans</Out>, so ask a lawyer about the claim first.</p>
    </>
  ),
  power: <p>The owner complains at the electricity or water office first and notes the complaint number. We follow up with the office. A wire that is down or on fire: <Tel n="112" />.</p>,
  rules: <><p>Keep the contract, the messages and pictures of the app: the price, the fee, the returned goods. Complain in the app first and note the complaint number.</p><p>Shops may ask together for a fair rule. They never agree among themselves on a selling price or to stop buying: that can break the law. The Legal Wing reads the letter first.</p></>,
  licence: (
    <>
      <p><b>Food licence:</b> it needs no renewal any more, but <Out href="https://www.scconline.com/blog/post/2026/03/14/fssai-licensing-registration-amendment-regulations-2026/">the yearly fee must be paid, or it stops</Out>. Since 1 April 2026 a sale of up to &#8377;1.5 crore a year needs only a registration. Street vendors registered under the vendors&rsquo; law <Out href="https://fssai.gov.in/upload/uploadfiles/files/Press%20Release_FSSAI%20Reforms_130326.pdf">count as registered</Out>.</p>
      <p><b>Trade licence:</b> ask the municipality or the panchayat for the last date, because it differs from place to place. The owner pays online or at the office, and never through us.</p>
    </>
  ),
  tax: <><p>Read the last day on the notice first, and write it below. An accountant reads the notice before anybody answers it. GST help desk: <Tel n="1800 103 4786" />.</p><p>GST registration for goods usually starts above &#8377;40 lakh a year in Andhra Pradesh and &#8377;20 lakh in Telangana, and for services above &#8377;20 lakh. Some businesses need it earlier, so ask the accountant. We help to pay tax correctly, never to hide it.</p></>,
  register: <p>Udyam registration is free, only on the government&rsquo;s page <Out href="https://udyamregistration.gov.in">udyamregistration.gov.in</Out>. Help: <Tel n="83088 09334" />. The owner types the Aadhaar number and the code. We never write them down. Nobody pays an agent for it.</p>,
  loan: (
    <>
      <p><b>Street vendors:</b> the PM SVANidhi loan is up to &#8377;15,000, then &#8377;25,000, then &#8377;50,000, each after the one before is paid back. It <Out href="https://pib.gov.in/PressReleasePage.aspx?PRID=2225510">runs until March 2030</Out>, through the municipality and the bank.</p>
      <p><b>Small businesses:</b> a bank must <Out href="https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=84">decide within 14 working days</Out> on a loan of up to &#8377;25 lakh. If the bank gives no reply to a complaint for 30 days, the owner can write for free to the <Out href="https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=153">RBI Ombudsman</Out>, <Tel n="14448" />.</p>
      <p>The bank decides. We never promise a loan, never stand surety, and nobody pays for help with a file.</p>
    </>
  ),
  other: <p>A first business of a person under 35 goes to the Youth Wing, a home business or savings group to the Women&rsquo;s Wing, and the pay of shop staff to the Workers&rsquo; Wing. {legalAid}</p>,
};

/** The official help comes first. The wing never replaces the police, a bank, an accountant or an office. */
export const OfficialHelp = ({ type }: { type: TraderType }) => (
  <div className={cx("space-y-2 rounded-md px-4 py-3 text-sm", type === "fraud" || type === "loss" ? "bg-red-50 text-red-900" : "bg-gold-50")}>
    {help[type]}
    <p><b>No money, ever:</b> nobody in the wing takes money from a shop, or carries money to an officer.</p>
  </div>
);

export function TraderRowItem({ c, today }: { c: TraderRow; today: string }) {
  return (
    <li>
      <Link href={`${TRADERS}/problems/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.title}
          <span className="block text-[13px] font-normal text-muted">{[traderTypes[c.type], placeOf(c), c.people > 1 && `${c.people} businesses`, c.holder, c.ticketNo].filter(Boolean).join(" · ")}</span>
          {c.due && c.status !== "closed" && <span className="block text-[13px] text-muted">Last day on the paper: {fmtDay(c.due)}</span>}
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.status !== "closed" && c.nextDate && <span className="text-right text-[13px] text-muted">{c.nextWhat && <span className="block max-w-52 truncate">{c.nextWhat}</span>}<DayPill day={c.nextDate} today={today} /></span>}
        {c.status !== "closed" && c.answered ? <Pill tone="gold">Answer to tell</Pill> : <Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} />}
      </Link>
    </li>
  );
}
