import { useActionState, type ReactNode } from "react";
import Link from "@/components/Link";
import { Field, FormCard, inputCls, Submit, useKeepValuesSubmit } from "@/components/forms/fields";
import { courseText, fill } from "@/content/courses";
import { learnSignIn, learnSignOut, type SignInError } from "@/actions";
import type { AskedQuestion } from "@/lib/courses";
import type { Locale } from "@/lib/locales";
import { usePage } from "@/lib/page";

/* Pieces that the Courses pages share. */

export const bigBtn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 py-3 text-[16px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";
export const gold = "bg-gold-500 text-teal-950 hover:bg-gold-400";
export const teal = "bg-teal-700 text-white hover:bg-teal-800";
export const line = "bg-white text-teal-800 ring-1 ring-teal-700/40 hover:bg-teal-50";

export function Bar({ share, done }: { share: number; done?: boolean }) {
  return (
    <div aria-hidden className="h-2 overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full ${done ? "bg-teal-700" : "bg-gold-500"}`} style={{ width: `${Math.round(share * 100)}%` }} />
    </div>
  );
}

/** Membership number and mobile, as on My party work. No password. */
export function SignIn() {
  const { lang, t } = usePage();
  const w = courseText[lang];
  const f = t.forms;
  const [state, action, pending] = useActionState<{ error: SignInError } | null, FormData>(learnSignIn, null);
  const onSubmit = useKeepValuesSubmit(action);
  return (
    <FormCard title={w.signTitle}>
      <p className="-mt-4 mb-6 text-muted">{w.signText}</p>
      <form onSubmit={onSubmit} action={action} className="space-y-6">
        {state && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[15px] text-red-800">{f.errors[state.error]}</p>}
        <Field label={t.join.memberNo} hint={t.invite.memberNoHint} f={f} htmlFor="memberNo">
          <input id="memberNo" name="memberNo" required maxLength={20} placeholder="PVP-AP-000001" autoCapitalize="characters" className={`${inputCls} uppercase`} />
        </Field>
        <Field label={f.mobile} hint={t.invite.mobileHint} f={f} htmlFor="mobile">
          <input id="mobile" name="mobile" required inputMode="numeric" autoComplete="tel-national" maxLength={14} className={inputCls} />
        </Field>
        <Submit f={{ ...f, submit: w.signIn }} pending={pending} />
        <p className="text-[15px] text-muted">
          {t.invite.notMember}{" "}
          <Link href={`/${lang}/join`} className="font-semibold text-teal-700 underline">{t.nav.join}</Link>
        </p>
      </form>
    </FormCard>
  );
}

export function SignedIn({ me, lang }: { me: { name: string; memberNo: string }; lang: Locale }) {
  const w = courseText[lang];
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-teal-50 px-6 py-4">
      <div className="min-w-0">
        <p className="font-semibold">{fill(w.hello, { name: me.name })}</p>
        <p className="text-[14px] text-muted">{me.memberNo} · {w.signOutHint}</p>
      </div>
      <button type="button" onClick={() => void learnSignOut()} className="min-h-11 font-semibold text-teal-800 underline">{w.signOut}</button>
    </div>
  );
}

/** One question with its answers as big buttons. */
export function Ask({ q, n, of, lang, chosen, wrong, onChoose }: { q: AskedQuestion; n: number; of: number; lang: Locale; chosen?: number; wrong?: boolean; onChoose: (i: number) => void }) {
  const w = courseText[lang];
  return (
    <fieldset>
      <legend className="mb-3">
        <span className="block text-[14px] text-muted">{fill(w.questionOf, { a: n, b: of })}{wrong && <span className="ml-2 font-semibold text-red-700">{w.wrong}</span>}</span>
        <span className="block text-lg font-semibold leading-snug">{q.q[lang]}</span>
      </legend>
      <div className="grid gap-2.5">
        {q.options.map((o, i) => (
          <label
            key={i}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 ring-1 transition has-focus-visible:ring-2 ${chosen === i ? (wrong ? "bg-red-50 ring-red-400" : "bg-teal-50 ring-teal-700") : "bg-white ring-line hover:bg-teal-50/50"}`}
          >
            <input type="radio" name={q.id} checked={chosen === i} onChange={() => onChoose(i)} className="size-5 shrink-0 accent-teal-700" />
            <span className="text-[16px]">{o[lang]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const Alert = ({ children }: { children: ReactNode }) => <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[15px] text-red-800">{children}</p>;
