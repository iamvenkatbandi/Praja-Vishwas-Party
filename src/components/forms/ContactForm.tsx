
import { useActionState, useState } from "react";
import Link from "@/components/Link";
import { submitMessageAction, type FormResult } from "@/actions";
import type { Dict } from "@/content/en";
import { Field, FormCard, Honeypot, inputCls, Submit, Success, useKeepValuesSubmit, useShowResult } from "./fields";

export default function ContactForm({ t, lang, topic }: { t: Pick<Dict, "forms" | "contact">; lang: "te" | "en"; topic?: string }) {
  const f = t.forms;
  const [state, action, pending] = useActionState<FormResult | null, FormData>(submitMessageAction, null);
  const [chosen, setChosen] = useState(topic && topic in t.contact.topics ? topic : "general");
  const onSubmit = useKeepValuesSubmit(action);
  const result = useShowResult(state);
  const err = state && !state.ok ? state : null;
  const fe = (name: string) => (err && err.field === name ? f.errors[err.error] : undefined);
  if (state?.ok) return <div ref={result}><Success title={t.contact.successTitle} text={t.contact.successText} /></div>;
  return (
    <div ref={result}>
      <FormCard>
        <form onSubmit={onSubmit} action={action} className="space-y-6">
          <Honeypot />
          {err && <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3">{f.errors[err.error]}</p>}
          <Field label={f.fullName} f={f} htmlFor="name" error={fe("name")}>
            <input id="name" name="name" required autoComplete="name" maxLength={120} className={inputCls} />
          </Field>
          <p className="text-[15px] text-muted">{t.contact.replyHint}</p>
          <div className="grid sm:grid-cols-2 gap-5">
            <Field label={f.mobile} f={f} htmlFor="mobile" optional error={fe("mobile")}>
              <input id="mobile" name="mobile" inputMode="numeric" maxLength={10} className={inputCls} />
            </Field>
            <Field label={f.email} f={f} htmlFor="email" optional error={fe("email")}>
              <input id="email" name="email" type="email" maxLength={160} className={inputCls} />
            </Field>
          </div>
          <Field label={t.contact.topic} f={f} htmlFor="topic">
            <select id="topic" name="topic" value={chosen} onChange={(e) => setChosen(e.target.value)} className={inputCls}>
              {Object.entries(t.contact.topics).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
          {chosen === "problem" && (
            <p className="rounded-2xl bg-gold-50 ring-1 ring-gold-100 px-4 py-3 text-[15px] leading-relaxed">
              {t.contact.problemHint}{" "}
              <Link href={`/${lang}/grievance`} className="font-semibold text-teal-700 underline">{t.contact.problemLink}</Link>
            </p>
          )}
          <Field label={t.contact.message} f={f} htmlFor="body" error={fe("body")}>
            <textarea id="body" name="body" rows={6} required maxLength={4000} className={inputCls} />
          </Field>
          <Submit f={f} pending={pending} />
        </form>
      </FormCard>
    </div>
  );
}
