
import { useActionState } from "react";
import { submitGrievanceAction, lookupGrievanceAction, type FormResult, type GrievanceLookup } from "@/actions";
import type { Dict } from "@/content/en";
import { Check, Field, FormCard, Honeypot, inputCls, OtpField, PlaceFields, Submit, Success, useKeepValuesSubmit, useShowResult } from "./fields";

type T = Pick<Dict, "forms" | "grievance">;

export default function GrievanceForm({ t, lang }: { t: T; lang: "te" | "en" }) {
  const f = t.forms;
  const g = t.grievance;
  const [state, action, pending] = useActionState<FormResult | null, FormData>(submitGrievanceAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  const result = useShowResult(state);
  const err = state && !state.ok ? state : null;
  const fe = (name: string) => (err && err.field === name ? f.errors[err.error] : undefined);
  if (state?.ok)
    return (
      <div ref={result}>
        <Success title={g.successTitle} text={g.successText}>
          <div className="mt-8 rounded-2xl bg-white/10 ring-1 ring-white/15 p-6">
            <p className="text-[13px] uppercase tracking-[0.14em] text-gold-400 font-semibold">{g.ticketNo}</p>
            <p className="font-display text-3xl font-semibold mt-1 tracking-wide">{state.ref}</p>
          </div>
        </Success>
      </div>
    );
  return (
    <div ref={result}>
      <FormCard title={g.formTitle}>
        <form onSubmit={onSubmit} action={action} className="space-y-6">
          <input type="hidden" name="language" value={lang} />
          <Honeypot />
          {err && <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3">{f.errors[err.error]}</p>}
          <Field label={f.fullName} f={f} htmlFor="name" error={fe("name")}>
            <input id="name" name="name" required autoComplete="name" maxLength={120} className={inputCls} />
          </Field>
          <OtpField f={f} error={fe("mobile") || fe("token")} />
          <PlaceFields f={f} lang={lang} errors={{ state: fe("state"), district: fe("district") }} />
          <div className="grid sm:grid-cols-2 gap-5">
            <Field label={g.mandal} f={f} htmlFor="mandal" optional>
              <input id="mandal" name="mandal" maxLength={120} className={inputCls} />
            </Field>
            <Field label={g.village} f={f} htmlFor="village" optional>
              <input id="village" name="village" maxLength={120} className={inputCls} />
            </Field>
          </div>
          <Field label={g.category} f={f} htmlFor="category" error={fe("category")}>
            <select id="category" name="category" required defaultValue="" className={inputCls}>
              <option value="">{f.choose}</option>
              {Object.entries(g.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label={g.description} hint={g.descriptionHint} f={f} htmlFor="description" error={fe("description")}>
            <textarea id="description" name="description" rows={6} required minLength={30} maxLength={4000} className={inputCls} />
          </Field>
          <div className="rounded-2xl bg-paper p-5 ring-1 ring-line">
            <Check name="consentMember" required>
              {g.consent}{" "}
              <a href={`/${lang}/privacy`} target="_blank" className="font-semibold text-teal-700 underline">{f.privacyLink}</a>
            </Check>
          </div>
          <Submit f={f} pending={pending} />
        </form>
      </FormCard>
    </div>
  );
}

export function GrievanceStatus({ t, lang }: { t: T; lang: "te" | "en" }) {
  const g = t.grievance;
  const f = t.forms;
  const [state, action, pending] = useActionState<GrievanceLookup | null, FormData>(lookupGrievanceAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric" });
  const steps = ["new", "in_review", "forwarded", "resolved"] as const;
  return (
    <div className="rounded-[32px] bg-teal-900 text-white p-6 sm:p-8">
      <h2 className="font-display text-2xl font-semibold">{g.statusTitle}</h2>
      <p className="mt-2 text-teal-100/85">{g.statusLead}</p>
      <form onSubmit={onSubmit} action={action} className="mt-5 grid gap-3">
        <input name="ticket" required placeholder="GRV-000123" aria-label={g.ticketNo} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/20 placeholder:text-white/40 uppercase focus:outline-none focus:ring-2 focus:ring-gold-400" />
        <input name="mobile" required inputMode="numeric" maxLength={10} placeholder={f.mobile} aria-label={f.mobile} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/20 placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-gold-400" />
        <button disabled={pending} className="rounded-full bg-gold-500 text-teal-950 px-6 py-3 font-semibold hover:bg-gold-400 disabled:opacity-60">{pending ? f.submitting : g.check}</button>
      </form>
      {state && !state.ok && <p role="alert" className="mt-4 rounded-xl bg-red-500/20 px-4 py-3 text-sm">{f.errors[state.error]}</p>}
      {state?.ok && (
        <div className="mt-6 rounded-2xl bg-white/10 p-5" role="status">
          <p className="text-[13px] uppercase tracking-[0.14em] text-gold-400 font-semibold">{state.ticketNo} · {g.categories[state.category as keyof typeof g.categories]}</p>
          <ol className="mt-4 grid grid-cols-4 gap-1.5">
            {steps.map((s, i) => {
              const reached = state.status === "closed" || steps.indexOf(state.status as (typeof steps)[number]) >= i;
              return (
                <li key={s} className="text-[12px] leading-tight">
                  <span className={`block h-1.5 rounded-full mb-2 ${reached ? "bg-gold-400" : "bg-white/15"}`} />
                  <span className={reached ? "text-white" : "text-white/50"}>{g.statusNames[s]}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 font-semibold">{g.statusNames[state.status]}</p>
          <p className="mt-3 text-[13px] text-teal-100/70">{g.latestUpdate}</p>
          <p className="mt-1 text-teal-50">{state.publicUpdate || g.noUpdate}</p>
          <p className="mt-4 text-[12px] text-teal-100/60">{g.filed} {fmt(state.createdAt)}</p>
        </div>
      )}
    </div>
  );
}
