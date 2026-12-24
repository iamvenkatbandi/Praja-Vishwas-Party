
import { useActionState, useState } from "react";
import { submitMemberAction, type FormResult } from "@/actions";
import type { Dict } from "@/content/en";
import { useInvite } from "@/lib/referral";
import { useFormMode } from "@/lib/form-mode";
import type { JoinBox } from "@/lib/join-boxes";
import ShareLink from "@/components/site/ShareLink";
import PhotoField from "./PhotoField";
import { Check, Field, FormCard, Honeypot, inputCls, Mark, OtpField, PlaceFields, Submit, Success, useKeepValuesSubmit, useShowResult } from "./fields";

type Kind = "member" | "volunteer";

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
  t: Pick<Dict, "forms" | "join" | "photo">;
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
  const formRef = useShowResult(state);
  const mode = useFormMode();
  // Required unless the Founder made it optional in the control room (Application forms).
  const must = (box: JoinBox) => !mode?.optional.includes(box);
  const invite = useInvite(refCode);
  // Filled from the link they opened, unless they type something else. A code nobody owns is left out.
  const [typedRef, setTypedRef] = useState<string | null>(null);
  const refValue = typedRef ?? (invite.valid === false ? "" : invite.code);
  const [skillCount, setSkillCount] = useState(0);
  const err = state && !state.ok ? state : null;
  const fieldError = (name: string) => (err && err.field === name ? f.errors[err.error] : undefined);

  if (state?.ok) {
    return (
      <Success title={successTitle} text={successText}>
        <div className="mt-8 rounded-2xl bg-white/10 ring-1 ring-white/15 p-6">
          <p className="text-[13px] uppercase tracking-[0.14em] text-gold-400 font-semibold">{state.referral ? t.join.memberNo : applicationLabel}</p>
          <p className="font-display text-3xl font-semibold mt-1 tracking-wide">{state.ref}</p>
          {state.referral && state.application && <p className="mt-3 text-teal-100/85">{applicationLabel}: <strong>{state.application}</strong></p>}
        </div>
        {state.photo !== undefined && (
          <p className="mt-4 text-teal-100/90">
            {state.photo ? t.photo.keptNote : <>{t.photo.lostNote} <a href={`/${lang}/photo`} className="font-semibold text-white underline">{t.photo.addLink}</a></>}
          </p>
        )}
        {state.referral && (
          <div className="mt-8">
            <h3 className="font-display text-2xl font-semibold">{t.join.shareTitle}</h3>
            <p className="mt-2 text-teal-100/85">{t.join.shareText}</p>
            <ShareLink code={state.referral} message={t.join.shareMessage} t={t.join} />
          </div>
        )}
      </Success>
    );
  }

  const skills = Object.entries(f.skillList);
  return (
    <FormCard title={title} ref={formRef}>
      <form onSubmit={onSubmit} action={action} className="space-y-6" noValidate={false}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="language" value={lang} />
        <Honeypot />
        {err && (
          <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3 text-[15px]">
            {f.errors[err.error]}
          </p>
        )}
        {invite.valid && refValue === invite.code && (
          <p className="rounded-2xl bg-teal-50 px-4 py-3 text-[15px] font-medium text-teal-800 ring-1 ring-teal-100">✓ {t.join.invited}</p>
        )}
        {invite.valid === false && refCode && typedRef === null && (
          <p className="rounded-2xl bg-gold-50 px-4 py-3 text-[15px] ring-1 ring-gold-100">{t.join.invitedUnknown}</p>
        )}
        <Field label={f.fullName} hint={f.fullNameHint} f={f} htmlFor="name" error={fieldError("name")}>
          <input id="name" name="name" required autoComplete="name" maxLength={120} className={inputCls} />
        </Field>

        <OtpField f={f} error={fieldError("mobile") || fieldError("token")} />

        <div className={kind === "volunteer" ? "grid sm:grid-cols-2 gap-5" : undefined}>
          <Field label={f.dob} hint={f.dobHint} f={f} htmlFor="dob" error={fieldError("dob")}>
            <input id="dob" name="dob" type="date" required className={inputCls} />
          </Field>
          {kind === "volunteer" && (
            <Field label={f.hours} f={f} htmlFor="hours" optional={!must("hours")} error={fieldError("hours")}>
              <select id="hours" name="hours" required={must("hours")} className={inputCls} defaultValue="">
                <option value="">{f.choose}</option>
                {Object.entries(f.hoursList).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>

        <PlaceFields districtRequired f={f} lang={lang} errors={{ state: fieldError("state"), district: fieldError("district") }} />

        <div className="grid sm:grid-cols-2 gap-5">
          <Field label={f.constituency} f={f} htmlFor="constituency" optional={!must("constituency")} error={fieldError("constituency")}>
            <input id="constituency" name="constituency" required={must("constituency")} maxLength={120} className={inputCls} />
          </Field>
          <Field label={f.village} f={f} htmlFor="village" optional={!must("village")} error={fieldError("village")}>
            <input id="village" name="village" required={must("village")} maxLength={120} className={inputCls} />
          </Field>
        </div>

        <Field label={f.epic} hint={f.epicHint} f={f} htmlFor="epic" optional={!must("epic")} error={fieldError("epic")}>
          <input id="epic" name="epic" required={must("epic")} pattern="\s*[A-Za-z]{3}\s*[0-9]{7}\s*|\s*[A-Za-z]{2}/[0-9]{2}/[0-9]{3}/[0-9]{6}\s*" title={f.errors.epic} maxLength={20} autoCapitalize="characters" className={`${inputCls} uppercase tracking-wider`} />
        </Field>

        {mode?.photos && (
          <fieldset className="space-y-3">
            <legend className="float-left mb-2 flex w-full flex-wrap items-baseline gap-x-2 text-[15px] font-semibold">
              {t.photo.label}
              <Mark f={f} optional={!must("photo")} />
            </legend>
            <p className="clear-both text-[13px] text-muted">{t.photo.hint}</p>
            <PhotoField required={must("photo")} t={t.photo} consent={t.photo.consent} error={fieldError("photo")} />
          </fieldset>
        )}

        <div className="grid sm:grid-cols-2 gap-5">
          <Field label={f.gender} f={f} htmlFor="gender" optional={!must("gender")} error={fieldError("gender")}>
            <select id="gender" name="gender" required={must("gender")} className={inputCls} defaultValue="">
              <option value="">{f.choose}</option>
              {Object.entries(f.genders).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          {kind === "volunteer" && (
            <Field label={f.occupation} f={f} htmlFor="occupation" optional={!must("occupation")} error={fieldError("occupation")}>
              <input id="occupation" name="occupation" required={must("occupation")} maxLength={120} className={inputCls} />
            </Field>
          )}
        </div>

        {kind === "volunteer" && (
          <fieldset className="space-y-3">
            <legend className="flex w-full flex-wrap items-baseline gap-x-2 text-[15px] font-semibold">
              {f.skills}
              <Mark f={f} optional={!must("skills")} />
            </legend>
            <div className="grid sm:grid-cols-2 gap-2">
              {skills.map(([k, v], i) => (
                <label key={k} className="flex items-center gap-3 rounded-2xl ring-1 ring-line px-4 py-3 cursor-pointer has-[:checked]:ring-2 has-[:checked]:ring-teal-600 has-[:checked]:bg-teal-50 transition">
                  <input
                    type="checkbox" name="skills" value={k} className="size-4 accent-teal-700"
                    // The browser cannot ask for "at least one", so the first box carries the message.
                    ref={i === 0 ? (el) => el?.setCustomValidity(skillCount || !must("skills") ? "" : f.errors.required) : undefined}
                    onChange={(e) => setSkillCount((n) => n + (e.target.checked ? 1 : -1))}
                  />
                  {v}
                </label>
              ))}
            </div>
            {fieldError("skills") && <p role="alert" className="text-[13px] font-medium text-red-700">{fieldError("skills")}</p>}
          </fieldset>
        )}

        <div className="grid sm:grid-cols-2 gap-5">
          <Field label={f.email} f={f} htmlFor="email" optional={!must("email")} error={fieldError("email")}>
            <input id="email" name="email" required={must("email")} type="email" autoComplete="email" maxLength={160} className={inputCls} />
          </Field>
          <Field label={f.referral} hint={f.referralHint} f={f} htmlFor="ref" optional error={fieldError("ref")}>
            <input id="ref" name="ref" value={refValue} onChange={(e) => setTypedRef(e.target.value)} maxLength={12} autoCapitalize="characters" autoComplete="off" className={`${inputCls} uppercase`} />
          </Field>
        </div>

        <div className="space-y-3 rounded-2xl bg-paper p-5 ring-1 ring-line">
          <Check name="consentMember" required>
            {f.consentMember}{" "}
            <a href={`/${lang}/privacy`} target="_blank" className="font-semibold text-teal-700 underline">
              {f.privacyLink}
            </a>{" "}
            <Mark f={f} />
          </Check>
          <Check name="consentUpdates">{f.consentUpdates} <Mark f={f} optional /></Check>
          {fieldError("consentMember") && <p className="text-[13px] font-medium text-red-700">{fieldError("consentMember")}</p>}
        </div>

        <Submit f={f} pending={pending} />
      </form>
    </FormCard>
  );
}
