import type { Metadata } from "next";
import Link from "next/link";
import { pageSetup } from "@/lib/page";
import { publishedEvents } from "@/lib/content";
import { states } from "@/lib/places";
import { ButtonLink, Container, Icon, PageHero } from "@/components/site/ui";

export const revalidate = 60;

export async function generateMetadata({ params }: PageProps<"/[lang]/events">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.events.kicker };
}

export default async function Events({ params }: PageProps<"/[lang]/events">) {
  const { lang, t } = await pageSetup(params);
  const events = await publishedEvents();
  // eslint-disable-next-line react-hooks/purity
  const cutoff = Date.now() - 6 * 3600e3;
  const upcoming = events.filter((e) => new Date(e.startsAt).getTime() >= cutoff);
  const past = events.filter((e) => new Date(e.startsAt).getTime() < cutoff).reverse().slice(0, 12);
  const loc = lang === "te" ? "te-IN" : "en-IN";
  const day = (iso: string) => new Date(iso).toLocaleDateString(loc, { day: "numeric", timeZone: "Asia/Kolkata" });
  const mon = (iso: string) => new Date(iso).toLocaleDateString(loc, { month: "short", timeZone: "Asia/Kolkata" });
  const when = (iso: string) => new Date(iso).toLocaleString(loc, { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const place = (e: (typeof events)[number]) => [e.venue, e.district, states[e.state as "AP" | "TG"]?.[lang]].filter(Boolean).join(", ");

  return (
    <>
      <PageHero kicker={t.events.kicker} title={t.events.title} lead={t.events.lead} />
      <Container className="py-20">
        {upcoming.length === 0 ? (
          <div className="rounded-[32px] border-2 border-dashed border-line p-12 text-center max-w-2xl mx-auto">
            <span className="mx-auto grid place-items-center size-14 rounded-2xl bg-teal-50 text-teal-700"><Icon name="pin" className="size-7" /></span>
            <p className="mt-6 text-lg text-muted leading-relaxed">{t.events.empty}</p>
            <div className="mt-8"><ButtonLink href={`/${lang}/join`}>{t.nav.join}</ButtonLink></div>
          </div>
        ) : (
          <>
            <h2 className="font-display text-3xl font-semibold">{t.events.upcoming}</h2>
            <ul className="mt-8 space-y-5">
              {upcoming.map((e) => (
                <li key={e.id} className={`rounded-3xl bg-white ring-1 ring-line p-6 sm:p-8 flex gap-6 ${e.status === "cancelled" ? "opacity-60" : ""}`}>
                  <div className="shrink-0 w-20 rounded-2xl bg-teal-800 text-white text-center py-3 h-fit">
                    <p className="font-display text-3xl font-semibold leading-none">{day(e.startsAt)}</p>
                    <p className="mt-1 text-[13px] uppercase tracking-wider text-gold-400">{mon(e.startsAt)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className={`font-display text-2xl font-semibold ${e.status === "cancelled" ? "line-through" : ""}`}>{e.title[lang]}</h3>
                    <p className="mt-2 text-teal-700 font-semibold">{when(e.startsAt)}</p>
                    <p className="mt-1 text-muted flex items-start gap-1.5"><Icon name="pin" className="size-4 mt-1 shrink-0" />{place(e)}</p>
                    {e.body[lang] && <p className="mt-4 text-ink/85 leading-relaxed whitespace-pre-line">{e.body[lang]}</p>}
                    {e.volunteersNeeded > 0 && e.status !== "cancelled" && (
                      <Link href={`/${lang}/volunteer`} className="mt-5 inline-flex rounded-full bg-gold-500 text-teal-950 px-5 py-2.5 font-semibold hover:bg-gold-400 transition">{t.events.volunteerCta}</Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {past.length > 0 && (
          <>
            <h2 className="font-display text-2xl font-semibold mt-20">{t.events.past}</h2>
            <ul className="mt-6 grid md:grid-cols-2 gap-4">
              {past.map((e) => (
                <li key={e.id} className="rounded-2xl ring-1 ring-line p-5 bg-white/60">
                  <p className="text-[13px] text-muted">{day(e.startsAt)} {mon(e.startsAt)}</p>
                  <p className="font-semibold mt-1">{e.title[lang]}</p>
                  <p className="text-[14px] text-muted">{place(e)}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Container>
    </>
  );
}
