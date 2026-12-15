"use client";

import { useActionState } from "react";
import { submitMessageAction, type FormResult } from "@/app/actions";
import type { Dict } from "@/content/en";
import { Field, FormCard, Honeypot, inputCls, Submit, Success, useKeepValuesSubmit } from "./fields";

export default function ContactForm({ t, topic }: { t: Pick<Dict, "forms" | "contact">; topic?: string }) {
  const f = t.forms;
  const [state, action, pending] = useActionState<FormResult | null, FormData>(submitMessageAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  const err = state && !state.ok ? state : null;
  const fe = (name: string) => (err && err.field === name ? f.errors[err.error] : undefined);
  if (state?.ok) return <Success title={t.contact.successTitle} text={t.contact.successText} />;
  return (
    <FormCard>
      <form onSubmit={onSubmit} action={action} className="space-y-6">
        <Honeypot />
        {err && <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3">{f.errors[err.error]}</p>}
        <Field label={f.fullName} f={f} htmlFor="name" error={fe("name")}>
          <input id="name" name="name" required autoComplete="name" maxLength={120} className={inputCls} />
        </Field>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label={f.mobile} f={f} htmlFor="mobile" optional error={fe("mobile")}>
            <input id="mobile" name="mobile" inputMode="numeric" maxLength={10} className={inputCls} />
          </Field>
          <Field label={f.email} f={f} htmlFor="email" optional>
            <input id="email" name="email" type="email" maxLength={160} className={inputCls} />
          </Field>
        </div>
        <Field label={t.contact.topic} f={f} htmlFor="topic">
          <select id="topic" name="topic" defaultValue={topic && topic in t.contact.topics ? topic : "general"} className={inputCls}>
            {Object.entries(t.contact.topics).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label={t.contact.message} f={f} htmlFor="body" error={fe("body")}>
          <textarea id="body" name="body" rows={6} required maxLength={4000} className={inputCls} />
        </Field>
        <Submit f={f} pending={pending} />
      </form>
    </FormCard>
  );
}
