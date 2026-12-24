import { useActionState } from "react";
import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { Container, PageHero } from "@/components/site/ui";
import { Field, FormCard, inputCls, Submit, useKeepValuesSubmit, useShowResult } from "@/components/forms/fields";
import { workKinds, workLabel, workText, type WorkText } from "@/content/work";
import { myWorkAction, type MyWork as Result } from "@/actions";
import type { Dict } from "@/content/en";
import type { Locale } from "@/lib/locales";

type Err = NonNullable<Exclude<Result, { ok: true }>["error"]>;
const errorText = (e: Err, w: WorkText, f: Dict["forms"]) => (Object.hasOwn(w.errors, e) ? w.errors[e as keyof WorkText["errors"]] : f.errors[e as "rate" | "mobile" | "memberMatch"]);

const indiaDay = (ago = 0) => new Date(Date.now() + 5.5 * 3600e3 - ago * 864e5).toISOString().slice(0, 10);

/** Members see the party work recorded for them, and report what they did. No login: member number and mobile together. */
export default function MyWork() {
  const { lang, t } = usePage();
  const w = workText[lang];
  const f = t.forms;
  const [state, action, pending] = useActionState<Result | null, FormData>(myWorkAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  return (
    <>
      <SiteMeta title={w.kicker} description={w.lead} />
      <PageHero kicker={w.kicker} title={w.title} lead={w.lead} />
      <Container className="py-16">
        <div className="mx-auto max-w-3xl">
          {state?.ok ? (
            <Record state={state} action={action} pending={pending} lang={lang} t={t} />
          ) : (
            <FormCard title={w.formTitle}>
              <form onSubmit={onSubmit} action={action} className="space-y-6">
                {state && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[15px] text-red-800">{errorText(state.error, w, f)}</p>}
                <Field label={t.join.memberNo} hint={t.invite.memberNoHint} f={f} htmlFor="memberNo">
                  <input id="memberNo" name="memberNo" required maxLength={20} placeholder="PVP-AP-000001" autoCapitalize="characters" className={`${inputCls} uppercase`} />
                </Field>
                <Field label={f.mobile} hint={t.invite.mobileHint} f={f} htmlFor="mobile">
                  <input id="mobile" name="mobile" required inputMode="numeric" autoComplete="tel-national" maxLength={14} className={inputCls} />
                </Field>
                <Submit f={{ ...f, submit: w.show }} pending={pending} />
                <p className="text-[15px] text-muted">
                  {t.invite.notMember}{" "}
                  <a href={`/${lang}/join`} className="font-semibold text-teal-700 underline">{t.nav.join}</a>
                </p>
              </form>
            </FormCard>
          )}
          <p className="mt-8 text-[14px] leading-relaxed text-muted">{w.privacy}</p>
        </div>
      </Container>
    </>
  );
}

function Record({ state, action, pending, lang, t }: { state: Extract<Result, { ok: true }>; action: (fd: FormData) => void; pending: boolean; lang: Locale; t: Dict }) {
  const w = workText[lang];
  const f = t.forms;
  const onSubmit = useKeepValuesSubmit(action);
  const ref = useShowResult(state);
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const marks = { waiting: [w.waiting, "bg-gold-100 text-ink"], confirmed: [w.confirmed, "bg-teal-50 text-teal-800"], declined: [w.declined, "bg-red-50 text-red-800"] } as const;
  return (
    <div ref={ref} className="space-y-8">
      <dl className="grid grid-cols-2 gap-4">
        {([[w.days30, state.days30], [w.days90, state.days90]] as const).map(([label, n]) => (
          <div key={label} className="rounded-3xl bg-teal-800 p-6 text-white">
            <dt className="text-[14px] text-teal-100/90">{label}</dt>
            <dd className="font-display mt-1 text-4xl font-semibold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      {state.posts.length > 0 && (
        <FormCard title={w.posts}>
          <ul className="space-y-4">
            {state.posts.map((p, i) => (
              <li key={i}>
                <p className="font-semibold">{p[lang]}</p>
                <p className="text-[15px] text-muted">{w.postDays.replace("{n}", String(p.days)).replace("{target}", String(p.target))}</p>
              </li>
            ))}
          </ul>
        </FormCard>
      )}
      <FormCard title={w.report}>
        <form key={state.reports} onSubmit={onSubmit} action={action} className="space-y-6">
          {state.sent && <p role="status" className="rounded-2xl bg-teal-50 px-4 py-3 text-[15px] font-medium text-teal-900">{w.sent}</p>}
          {state.error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[15px] text-red-800">{errorText(state.error, w, f)}</p>}
          <input type="hidden" name="memberNo" value={state.memberNo} />
          <input type="hidden" name="mobile" value={state.mobile} />
          <Field label={w.kind} f={f} htmlFor="kind">
            <select id="kind" name="kind" required defaultValue="" className={inputCls}>
              <option value="">{f.choose}</option>
              {Object.entries(workKinds).map(([k, x]) => <option key={k} value={k}>{x[lang]}</option>)}
            </select>
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={w.date} hint={w.dateHint} f={f} htmlFor="date">
              <input id="date" name="date" type="date" required defaultValue={indiaDay()} min={indiaDay(60)} max={indiaDay()} className={inputCls} />
            </Field>
            <Field label={w.place} hint={w.placeHint} optional f={f} htmlFor="place">
              <input id="place" name="place" maxLength={120} className={inputCls} />
            </Field>
          </div>
          <Field label={w.note} hint={w.noteHint} optional f={f} htmlFor="note">
            <textarea id="note" name="note" rows={3} maxLength={500} className={inputCls} />
          </Field>
          <Submit f={{ ...f, submit: w.send }} pending={pending} />
        </form>
      </FormCard>
      <FormCard title={w.list}>
        {state.items.length ? (
          <ul className="divide-y divide-line">
            {state.items.map((x, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <span>
                  <span className="block font-semibold">{workLabel(x.kind, lang)}</span>
                  <span className="text-[14px] text-muted">{day(x.date)}{x.reason ? ` · ${x.reason}` : ""}</span>
                </span>
                <span className={`rounded-full px-3 py-1 text-[13px] font-medium ${marks[x.status][1]}`}>{marks[x.status][0]}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">{w.empty}</p>}
      </FormCard>
    </div>
  );
}
