import { useNavigate, useParams } from "react-router";
import { usePage } from "@/lib/page";
import { useView } from "@/lib/api";
import { SiteMeta } from "@/components/Meta";
import { Container, PageHero } from "@/components/site/ui";

/** The page the QR code on a membership card opens: is this card genuine? */
export default function Verify() {
  const { lang, t } = usePage();
  const v = t.verify;
  const { no = "" } = useParams();
  const navigate = useNavigate();
  const { result } = useView("site.verify", { no });
  const since = (ym: string) => new Date(`${ym}-01T00:00:00+05:30`).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return (
    <>
      <SiteMeta title={v.kicker} description={v.lead} />
      <PageHero kicker={v.kicker} title={v.title} lead={v.lead} />
      <Container className="py-14">
        <div className="mx-auto max-w-xl space-y-6">
          {result && (
            <section
              className={`rounded-3xl p-7 ring-1 ${!result.found ? "bg-red-50 ring-red-200" : result.verified ? "bg-teal-50 ring-teal-100" : "bg-gold-50 ring-gold-100"}`}
              aria-live="polite"
            >
              <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-muted">{v.numberLabel}</p>
              <p className="font-display text-2xl font-semibold tracking-wide">{result.memberNo}</p>
              <p className={`mt-4 text-xl font-semibold ${!result.found ? "text-red-700" : result.verified ? "text-teal-800" : "text-gold-600"}`}>
                {!result.found ? v.invalid : result.verified ? `✓ ${v.valid}` : v.pending}
              </p>
              {result.found && (
                <dl className="mt-5 grid grid-cols-[140px_1fr] gap-y-2 text-[17px]">
                  <dt className="text-muted">{v.name}</dt>
                  <dd className="font-semibold">{result.name}</dd>
                  <dt className="text-muted">{v.type}</dt>
                  <dd className="font-semibold">{v[result.kind as "member" | "founder" | "volunteer"]}</dd>
                  <dt className="text-muted">{v.since}</dt>
                  <dd className="font-semibold">{since(result.since)}</dd>
                </dl>
              )}
              {result.found && <p className="mt-5 text-sm text-muted">{v.privacy}</p>}
            </section>
          )}
          <form
            className="flex flex-wrap gap-3 rounded-3xl bg-white p-6 ring-1 ring-line"
            onSubmit={(e) => {
              e.preventDefault();
              const n = String(new FormData(e.currentTarget).get("no") || "").trim();
              if (n) navigate(`/${lang}/verify/${encodeURIComponent(n.toUpperCase())}`);
            }}
          >
            <label className="w-full text-sm font-semibold" htmlFor="verify-no">{v.numberLabel}</label>
            <input id="verify-no" name="no" key={no} defaultValue={no} placeholder="PVP-AP-000001" className="min-w-0 flex-1 rounded-xl border border-line px-4 py-3 text-lg uppercase" />
            <button className="rounded-full bg-teal-800 px-6 py-3 font-semibold text-white hover:bg-teal-900">{v.check}</button>
          </form>
        </div>
      </Container>
    </>
  );
}
