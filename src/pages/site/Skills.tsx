import { useActionState, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { Container, PageHero } from "@/components/site/ui";
import { Check, Field, FormCard, Honeypot, inputCls, OtpField, PlaceFields, Submit, Success, useKeepValuesSubmit, useShowResult } from "@/components/forms/fields";
import { submitSkillsAction, type FormResult } from "@/actions";
import { skillsText } from "@/content/skills";

/** The skills and experience form for leaders, members and karyakartas. ?no= fills in the membership number. */
export default function Skills() {
  const { lang, t } = usePage();
  const s = skillsText[lang];
  const f = t.forms;
  const [sp] = useSearchParams();
  const [state, action, pending] = useActionState<FormResult | null, FormData>(submitSkillsAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  const ref = useShowResult(state);
  const err = state && !state.ok ? state : null;
  const message = err && (err.error === "consent" ? s.consentError : f.errors[err.error]);
  const fe = (name: string) => (err && message && err.field === name ? message : undefined);

  const [making, setMaking] = useState(false);
  async function paperPdf() {
    setMaking(true);
    try {
      await (await import("@/pages/admin/docs/skillsForm")).downloadBlankSkillsForm(lang);
    } finally {
      setMaking(false);
    }
  }

  const select = (name: string, label: string, list: Record<string, string>, optional = false) => (
    <Field label={label} f={f} htmlFor={name} optional={optional} error={fe(name)}>
      <select id={name} name={name} defaultValue="" aria-invalid={!!fe(name)} className={inputCls}>
        <option value="">{f.choose}</option>
        {Object.entries(list).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </Field>
  );
  const box = (name: string, label: string, max = 120, hint?: string) => (
    <Field label={label} hint={hint} f={f} htmlFor={name} optional error={fe(name)}>
      <input id={name} name={name} maxLength={max} className={inputCls} />
    </Field>
  );
  const pick = (name: string, label: string, list: Record<string, string>, opts: { hint?: string; type?: "radio" | "checkbox"; required?: boolean } = {}) => (
    <fieldset className="space-y-3">
      <legend className="flex w-full items-baseline justify-between gap-3 text-[15px] font-semibold text-ink">
        {label}
        <span className="text-[12px] font-normal text-muted">{opts.required ? f.required : f.optional}</span>
      </legend>
      {opts.hint && <p className="text-[13px] text-muted">{opts.hint}</p>}
      <div className={`grid gap-2 ${opts.type === "radio" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {Object.entries(list).map(([k, v]) => (
          <label key={k} className="flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ring-line cursor-pointer transition has-[:checked]:bg-teal-50 has-[:checked]:ring-2 has-[:checked]:ring-teal-600">
            <input type={opts.type || "checkbox"} name={name} value={k} className="size-4 shrink-0 accent-teal-700" />
            {v}
          </label>
        ))}
      </div>
      {fe(name) && <p role="alert" className="text-[13px] font-medium text-red-700">{fe(name)}</p>}
    </fieldset>
  );

  return (
    <>
      <SiteMeta title={s.kicker} description={s.lead} />
      <PageHero kicker={s.kicker} title={s.title} lead={s.lead} />
      <Container className="py-16 md:py-20 grid items-start gap-12 lg:grid-cols-[0.7fr_1.3fr]">
        <div className="space-y-5 text-[17px] leading-relaxed text-ink/90 lg:sticky lg:top-28">
          <ul className="space-y-3">
            {s.points.map((p) => <li key={p} className="border-l-2 border-gold-500 pl-4">{p}</li>)}
          </ul>
          <p className="rounded-2xl bg-gold-50 px-4 py-3 text-[15px] ring-1 ring-gold-100">{s.avoid}</p>
          <div className="rounded-2xl bg-white p-5 text-[15px] ring-1 ring-line">
            <p className="font-semibold">{s.paper.title}</p>
            <p className="mt-1 text-muted">{s.paper.text}</p>
            <button type="button" onClick={paperPdf} disabled={making} className="mt-3 inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold text-teal-700 ring-1 ring-teal-600/30 hover:bg-teal-50 disabled:opacity-60">
              {making ? t.apply.paperMaking : t.apply.paperDownload}
            </button>
          </div>
        </div>
        {state?.ok ? (
          <Success title={s.successTitle} text={s.successText}>
            <div className="mt-8 rounded-2xl bg-white/10 p-6 ring-1 ring-white/15">
              <p className="text-[13px] font-semibold text-gold-400">{s.refLabel}</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-wide">{state.ref}</p>
            </div>
          </Success>
        ) : (
          <FormCard ref={ref}>
            <form onSubmit={onSubmit} action={action} className="space-y-12" noValidate>
              <Honeypot />
              {err && !err.field && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[15px] text-red-800">{message}</p>}
              <Part title={s.aboutYou}>
                {pick("group", s.group, s.groups, { type: "radio", required: true })}
                <Field label={f.fullName} f={f} htmlFor="name" error={fe("name")}>
                  <input id="name" name="name" autoComplete="name" maxLength={120} aria-invalid={!!fe("name")} className={inputCls} />
                </Field>
                <div>
                  <OtpField f={f} error={fe("mobile")} />
                  <p className="mt-1 text-[13px] text-muted">{s.mobileHintMember}</p>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={s.memberNo} hint={s.memberNoHint} f={f} htmlFor="typedMemberNo" optional error={fe("typedMemberNo")}>
                    <input id="typedMemberNo" name="typedMemberNo" defaultValue={(sp.get("no") || "").slice(0, 20)} maxLength={20} placeholder="PVP-AP-000001" autoCapitalize="characters" className={`${inputCls} uppercase`} />
                  </Field>
                  {select("age", s.age, s.ages)}
                </div>
                <Field label={f.email} f={f} htmlFor="email" optional error={fe("email")}>
                  <input id="email" name="email" type="email" autoComplete="email" maxLength={160} aria-invalid={!!fe("email")} className={inputCls} />
                </Field>
                <PlaceFields f={f} lang={lang} errors={{ state: fe("state"), district: fe("district") }} />
                <div className="grid gap-5 sm:grid-cols-2">
                  {box("constituency", f.constituency)}
                  {box("mandal", s.mandal)}
                  {box("village", f.village)}
                  {box("position", s.position, 160, s.positionHint)}
                </div>
              </Part>
              <Part title={s.work}>
                <div className="grid gap-5 sm:grid-cols-2">
                  {select("education", s.education, s.educations, true)}
                  {box("occupation", s.occupation)}
                </div>
                {pick("languages", s.languages, s.languageList)}
              </Part>
              <Part title={s.skillsPart}>
                {pick("skills", s.skills, s.skillList, { hint: s.skillsHint, required: true })}
                {box("otherSkills", s.otherSkills, 300)}
                {pick("interests", s.interests, s.interestList, { hint: s.interestsHint })}
              </Part>
              <Part title={s.experience}>
                {select("years", s.years, s.yearsList)}
                {pick("areas", s.areas, s.areaList)}
                <Field label={s.details} hint={s.detailsHint} f={f} htmlFor="details" optional error={fe("details")}>
                  <textarea id="details" name="details" rows={5} maxLength={3000} className={inputCls} />
                </Field>
                {pick("abilities", s.abilities, s.abilityList, { hint: s.abilitiesHint })}
                {select("hours", s.hours, f.hoursList)}
              </Part>
              <div className="space-y-3 rounded-2xl bg-paper p-5 ring-1 ring-line">
                <Check name="consent">
                  {s.consent}{" "}
                  <a href={`/${lang}/privacy`} target="_blank" className="font-semibold text-teal-700 underline">{f.privacyLink}</a>
                </Check>
                <Check name="consentUpdates">{f.consentUpdates}</Check>
                {fe("consent") && <p role="alert" className="text-[13px] font-medium text-red-700">{fe("consent")}</p>}
              </div>
              {/* The marked answer may be far up the page. */}
              {err?.field && <p className="text-[15px] font-medium text-red-700">{s.errorTop}</p>}
              <Submit f={f} pending={pending} />
            </form>
          </FormCard>
        )}
      </Container>
    </>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-6">
      <h2 className="border-b border-line pb-3 font-display text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
