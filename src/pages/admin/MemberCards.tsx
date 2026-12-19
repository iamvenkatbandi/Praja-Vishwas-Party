import { Suspense } from "react";
import { useSearchParams } from "react-router";
import { Search } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import MembershipCard from "./docs/MembershipCard";
import type { CardData } from "./docs/card";
import { Badge, Card, PageHead, btn, cx, input, secondary } from "./ui";

const Spin = () => (
  <div className="grid place-items-center py-10" aria-busy="true">
    <span className="size-6 animate-spin rounded-full border-4 border-teal-100 border-t-teal-700" />
  </div>
);

const sample: CardData = {
  name: "Sample Member",
  memberNo: "PVP-AP-000001",
  district: "Guntur",
  state: "AP",
  joined: new Date().toISOString(),
  kind: ["member"],
  status: "verified",
};

/** Membership card: the design, and any member's own card to preview and download. */
export default function MemberCards() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") || "";
  const id = sp.get("id") || "";
  return (
    <div className="pb-8">
      <AdminTitle title="Membership card" />
      <PageHead
        eyebrow="Documents"
        title="Membership card"
        sub="Preview the card each member gets. Find a member to see their own card, then download it to send on WhatsApp or to print."
      />
      <div className="grid items-start gap-6 xl:grid-cols-[360px_1fr]">
        <Card title="Find a member">
          <form
            role="search"
            className="relative"
            onSubmit={(e) => {
              e.preventDefault();
              const v = String(new FormData(e.currentTarget).get("q") || "").trim();
              setSp(v ? { q: v, ...(id ? { id } : {}) } : id ? { id } : {});
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input name="q" defaultValue={q} key={q} placeholder="Name, mobile or member no." aria-label="Search members" className={`${input} w-full pl-9`} />
          </form>
          <Suspense fallback={<Spin />}>
            <Results q={q} selected={id} onPick={(m) => setSp(q ? { q, id: m } : { id: m })} />
          </Suspense>
        </Card>
        <Card
          title={id ? "Member's card" : "Card design (sample)"}
          actions={id ? <button type="button" onClick={() => setSp(q ? { q } : {})} className={`${btn} ${secondary} min-h-8 py-1 text-xs`}>Show sample</button> : null}
        >
          <Suspense fallback={<Spin />}>{id ? <MemberCard id={id} /> : <MembershipCard card={sample} sample layout="side" />}</Suspense>
        </Card>
      </div>
    </div>
  );
}

function Results({ q, selected, onPick }: { q: string; selected: string; onPick: (id: string) => void }) {
  const { rows, total } = useView("admin.members", { q });
  if (!rows.length) return <p className="mt-4 text-sm text-muted">{q ? "No member matches that search." : "No members yet."}</p>;
  return (
    <>
      <p className="mb-2 mt-4 text-xs text-muted">{q ? `${total} found` : "Newest members"}{total > 12 ? ", showing 12" : ""}</p>
      <ul className="-mx-2 divide-y divide-line">
        {rows.slice(0, 12).map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => onPick(m.id)}
              className={cx("flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-teal-50/60", selected === m.id && "bg-teal-50")}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{m.name}</span>
                <span className="block text-xs text-muted">{m.memberNo} · {m.district}</span>
              </span>
              <Badge value={m.status} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function MemberCard({ id }: { id: string }) {
  const { card } = useView("admin.card", { id });
  if (!card) return null;
  return (
    <>
      <MembershipCard card={card} layout="side" />
      <p className="mt-4 text-sm">
        <Link href={`/admin/members/${card.id}`} className="font-semibold text-teal-700 underline">Open {card.name}&apos;s member page</Link>
      </p>
    </>
  );
}
