
import { useActionState, useState } from "react";
import { submitMemberAction, type FormResult } from "@/actions";
import type { Dict } from "@/content/en";
import { Check, Field, FormCard, Honeypot, inputCls, OtpField, PlaceFields, Submit, Success, useKeepValuesSubmit, useShowResult } from "./fields";

type Kind = "member" | "founder" | "volunteer";

export default function MemberForm({
  kind,
  lang,
  t,
  title,
  successTitle,
  successText,
  refCode,
  applicationLabel,
}: {
  kind: Kind;
  lang: "te" | "en";
  t: Pick<Dict, "forms" | "join">;
  title?: string;
  successTitle: string;
  successText: string;
  refCode?: string;
  /** Heading over the volunteer application number on the thank-you screen. */
  applicationLabel?: string;
}) {
  const f = t.forms;
  const [state, action, pending] = useActionState<FormResult | null, FormData>(submitMemberAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  const result = useShowResult(state);
  const [copied, setCopied] = useState(false);
  const err = state && !state.ok ? state : null;
  const fieldError = (name: string) => (err && err.field === name ? f.errors[err.error] : undefined);

  if (state?.ok) {
    const link = typeof window !== "undefined" ? `${window.location.origin}/${lang}/join?ref=${state.referral}` : "";
    const wa = `https://wa.me/?text=${encodeURIComponent(`${t.join.shareMessage} ${link}`)}`;
    return (
      <div ref={result}>
        <Success title={successTitle} text={successText}>
          <div className="mt-8 rounded-2xl bg-white/10 ring-1 ring-white/15 p-6">
            <p className="text-[13px] uppercase tracking-[0.14em] text-gold-400 font-semibold">{state.referral ? t.join.memberNo : applicationLabel}</p>
            <p className="font-display text-3xl font-semibold mt-1 tracking-wide">{state.ref}</p>
            {state.referral && state.application && <p className="mt-3 text-teal-100/85">{applicationLabel}: <strong>{state.application}</strong></p>}
          </div>
          {state.referral && (
            <div className="mt-8">
              <h3 className="font-display text-2xl font-semibold">{t.join.shareTitle}</h3>
              <p className="mt-2 text-teal-100/85">{t.join.shareText}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-full bg-gold-500 text-teal-950 px-6 py-3.5 font-semibold hover:bg-gold-400 transition">
                  {t.join.shareWhatsapp}
                </a>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
                  className="rounded-full ring-1 ring-white/40 px-6 py-3.5 font-semibold hover:bg-white/10 transition"
                >
                  {copied ? t.join.copied : t.join.copy}
                </button>
              </div>
            </div>
          )}
        </Success>
      </div>
    );
  }

  const skills = Object.entries(f.skillList);
  return (
    <div ref={result}>
      <FormCard title={title}>
        <form onSubmit={onSubmit} action={action} className="space-y-6" noValidate={false}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="language" value={lang} />
          <Honeypot />
          {err && (
            <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3 text-[15px]">
              {f.errors[err.error]}
            </p>
          )}
          <Field label={f.fullName} hint={f.fullNameHint} f={f} htmlFor="name" error={fieldError("name")}>
            <input id="name" name="name" required autoComplete="name" maxLength={120} className={inputCls} />
          </Field>

          <OtpField f={f} error={fieldError("mobile") || fieldError("token")} />

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label={f.dob} hint={f.dobHint} f={f} htmlFor="dob" error={fieldError("dob")}>
              <input id="dob" name="dob" type="date" required className={inputCls} />
            </Field>
            <Field label={f.gender} f={f} htmlFor="gender" optional>
              <select id="gender" name="gender" className={inputCls} defaultValue="">
                <option value="">{f.choose}</option>
                {Object.entries(f.genders).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <PlaceFields f={f} lang={lang} errors={{ state: fieldError("state"), district: fieldError("district") }} />

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label={f.constituency} f={f} htmlFor="constituency" optional>
              <input id="constituency" name="constituency" maxLength={120} className={inputCls} />
            </Field>
            <Field label={f.village} f={f} htmlFor="village" optional>
              <input id="village" name="village" maxLength={120} className={inputCls} />
            </Field>
          </div>

          <Field label={f.epic} hint={f.epicHint} f={f} htmlFor="epic" optional={kind !== "founder"} error={fieldError("epic")}>
            <input id="epic" name="epic" required={kind === "founder"} maxLength={20} autoCapitalize="characters" className={`${inputCls} uppercase tracking-wider`} />
          </Field>

          {kind === "volunteer" && (
            <>
              <fieldset className="space-y-3">
                <legend className="text-[15px] font-semibold">{f.skills}</legend>
                <div className="grid sm:grid-cols-2 gap-2">
                  {skills.map(([k, v]) => (
                    <label key={k} className="flex items-center gap-3 rounded-2xl ring-1 ring-line px-4 py-3 cursor-pointer has-[:checked]:ring-2 has-[:checked]:ring-teal-600 has-[:checked]:bg-teal-50 transition">
                      <input type="checkbox" name="skills" value={k} className="size-4 accent-teal-700" />
                      {v}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid sm:grid-cols-2 gap-5">
                <Field label={f.hours} f={f} htmlFor="hours">
                  <select id="hours" name="hours" required className={inputCls} defaultValue="">
                    <option value="">{f.choose}</option>
                    {Object.entries(f.hoursList).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={f.occupation} f={f} htmlFor="occupation" optional>
                  <input id="occupation" name="occupation" maxLength={120} className={inputCls} />
                </Field>
              </div>
            </>
          )}

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label={f.email} f={f} htmlFor="email" optional>
              <input id="email" name="email" type="email" autoComplete="email" maxLength={160} className={inputCls} />
            </Field>
            <Field label={f.referral} hint={f.referralHint} f={f} htmlFor="ref" optional>
              <input id="ref" name="ref" defaultValue={refCode} maxLength={12} className={`${inputCls} uppercase`} />
            </Field>
          </div>

          <div className="space-y-3 rounded-2xl bg-paper p-5 ring-1 ring-line">
            <Check name="consentMember" required>
              {f.consentMember}{" "}
              <a href={`/${lang}/privacy`} target="_blank" className="font-semibold text-teal-700 underline">
                {f.privacyLink}
              </a>
            </Check>
            <Check name="consentUpdates">{f.consentUpdates}</Check>
            {kind === "founder" && <Check name="consentPublic">{f.consentPublic}</Check>}
            {fieldError("consentMember") && <p className="text-[13px] font-medium text-red-700">{fieldError("consentMember")}</p>}
          </div>

          <Submit f={f} pending={pending} />
        </form>
      </FormCard>
    </div>
  );
}
