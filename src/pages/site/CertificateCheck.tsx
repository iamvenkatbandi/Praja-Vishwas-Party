import { useNavigate, useParams } from "react-router";
import { SiteMeta } from "@/components/Meta";
import { Container, PageHero } from "@/components/site/ui";
import { courseText } from "@/content/courses";
import { useView } from "@/lib/api";
import { usePage } from "@/lib/page";

/** The page the QR code on a certificate opens: is this certificate real? */
export default function CertificateCheck() {
  const { lang } = usePage();
  const w = courseText[lang];
  const { no = "" } = useParams();
  const navigate = useNavigate();
  const { result } = useView("learn.certificate", { no });
  return (
    <>
      <SiteMeta title={w.checkTitle} description={w.checkLead} />
      <PageHero kicker={w.kicker} title={w.checkTitle} lead={w.checkLead} />
      <Container className="py-14">
        <div className="mx-auto max-w-xl space-y-6">
          {result && (
            <section aria-live="polite" className={`rounded-3xl p-7 ring-1 ${result.found ? "bg-teal-50 ring-teal-100" : "bg-red-50 ring-red-200"}`}>
              <p className="text-[13px] font-semibold text-muted">{w.checkNumber}</p>
              <p className="font-display text-2xl font-semibold tracking-wide">{result.no}</p>
              <p className={`mt-4 text-xl font-semibold ${result.found ? "text-teal-800" : "text-red-700"}`}>{result.found ? `✓ ${w.real}` : w.notReal}</p>
              {result.found && (
                <>
                  <dl className="mt-5 grid grid-cols-[110px_1fr] gap-y-2 text-[17px]">
                    <dt className="text-muted">{w.name}</dt>
                    <dd className="font-semibold">{result.name}</dd>
                    <dt className="text-muted">{w.course}</dt>
                    <dd className="font-semibold">{result.title[lang]}</dd>
                    <dt className="text-muted">{w.date}</dt>
                    <dd className="font-semibold">{new Date(result.issuedAt).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}</dd>
                  </dl>
                  <p className="mt-5 text-sm text-muted">{w.checkPrivacy} {w.foot}</p>
                </>
              )}
            </section>
          )}
          <form
            className="flex flex-wrap gap-3 rounded-3xl bg-white p-6 ring-1 ring-line"
            onSubmit={(e) => {
              e.preventDefault();
              const n = String(new FormData(e.currentTarget).get("no") || "").trim();
              if (n) navigate(`/${lang}/certificate/${encodeURIComponent(n.toUpperCase())}`);
            }}
          >
            <label className="w-full text-sm font-semibold" htmlFor="cert-no">{w.checkNumber}</label>
            <input id="cert-no" name="no" key={no} defaultValue={no} placeholder="CERT-2027-00001" className="min-w-0 flex-1 rounded-xl border border-line px-4 py-3 text-lg uppercase" />
            <button className="rounded-full bg-teal-800 px-6 py-3 font-semibold text-white hover:bg-teal-900">{w.checkButton}</button>
          </form>
        </div>
      </Container>
    </>
  );
}
