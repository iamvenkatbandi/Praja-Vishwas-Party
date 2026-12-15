"use client";

import { useActionState } from "react";
import { submitApplicationAction, type FormResult } from "@/app/actions";
import type { Dict } from "@/content/en";
import { Check, Field, FormCard, Honeypot, inputCls, OtpField, PlaceFields, Submit, Success, useKeepValuesSubmit } from "./fields";

export default function ApplicationForm({ role, roleTitle, lang, t }: { role: string; roleTitle: string; lang: "te" | "en"; t: Pick<Dict, "forms" | "apply" | "coreTeam"> }) {
  const f = t.forms;
  const [state, action, pending] = useActionState<FormResult | null, FormData>(submitApplicationAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  const err = state && !state.ok ? state : null;
  const fe = (name: string) => (err && err.field === name ? f.errors[err.error] : undefined);

  if (state?.ok) {
    return (
      <Success title={t.apply.successTitle} text={`${t.apply.successText} ${state.ref}.`} />
    );
  }
  return (
    <FormCard title={`${t.apply.title}: ${roleTitle}`}>
      <form onSubmit={onSubmit} action={action} className="space-y-6">
        <input type="hidden" name="role" value={role} />
        <Honeypot />
        {err && (
          <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3 text-[15px]">
            {f.errors[err.error]}
          </p>
        )}
        <Field label={f.fullName} hint={f.fullNameHint} f={f} htmlFor="name" error={fe("name")}>
          <input id="name" name="name" required autoComplete="name" maxLength={120} className={inputCls} />
        </Field>
        <OtpField f={f} error={fe("mobile") || fe("token")} />
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label={f.email} f={f} htmlFor="email" optional>
            <input id="email" name="email" type="email" autoComplete="email" maxLength={160} className={inputCls} />
          </Field>
          <Field label={f.epic} f={f} htmlFor="epic" optional error={fe("epic")}>
            <input id="epic" name="epic" maxLength={20} className={`${inputCls} uppercase tracking-wider`} />
          </Field>
        </div>
        <PlaceFields f={f} lang={lang} errors={{ state: fe("state"), district: fe("district") }} />
        <Field label={f.occupation} f={f} htmlFor="occupation" optional>
          <input id="occupation" name="occupation" maxLength={160} className={inputCls} />
        </Field>
        <Field label={f.experience} f={f} htmlFor="experience" optional>
          <textarea id="experience" name="experience" rows={4} maxLength={3000} className={inputCls} />
        </Field>
        <Field label={f.statement} hint={f.statementHint} f={f} htmlFor="statement" error={fe("statement")}>
          <textarea id="statement" name="statement" rows={7} required minLength={150} maxLength={4000} className={inputCls} />
        </Field>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label={f.linkedin} hint={f.linkedinHint} f={f} htmlFor="profileUrl" optional>
            <input id="profileUrl" name="profileUrl" type="url" placeholder="https://" maxLength={300} className={inputCls} />
          </Field>
          <Field label={f.video} hint={f.videoHint} f={f} htmlFor="videoUrl" optional>
            <input id="videoUrl" name="videoUrl" type="url" placeholder="https://" maxLength={300} className={inputCls} />
          </Field>
        </div>
        <div className="space-y-3 rounded-2xl bg-paper p-5 ring-1 ring-line">
          <Check name="declCases" required>{f.declCases}</Check>
          <Check name="declParty" required>{f.declParty}</Check>
          <Check name="declTruth" required>{f.declTruth}</Check>
          <Check name="consentMember" required>
            {f.consentMember}{" "}
            <a href={`/${lang}/privacy`} target="_blank" className="font-semibold text-teal-700 underline">
              {f.privacyLink}
            </a>
          </Check>
          {(fe("declCases") || fe("declParty") || fe("declTruth") || fe("consentMember")) && (
            <p className="text-[13px] font-medium text-red-700">{fe("declCases") || fe("declParty") || fe("declTruth") || fe("consentMember")}</p>
          )}
        </div>
        <Submit f={f} pending={pending} />
      </form>
    </FormCard>
  );
}
