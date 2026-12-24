
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode, type Ref } from "react";
import { useFormStatus } from "react-dom";
import { requestOtpAction, verifyOtpAction, type ErrorKey } from "@/actions";
import { useFormMode } from "@/lib/form-mode";
import { states, stateCodes, type StateCode } from "@/lib/places";
import type { Dict } from "@/content/en";

export type F = Dict["forms"];

export const inputCls =
  "w-full rounded-2xl bg-white px-4 py-3.5 text-[16px] ring-1 ring-line placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-teal-600 transition aria-[invalid=true]:ring-red-500";

/** Says beside a label whether it must be filled in. Required stands out, optional stays quiet. */
export function Mark({ f, optional }: { f: F; optional?: boolean }) {
  return optional ? (
    <span className="shrink-0 text-[13px] font-normal text-muted">({f.optional})</span>
  ) : (
    <span className="shrink-0 text-[13px] font-semibold text-red-700"><span aria-hidden>* </span>{f.required}</span>
  );
}

export function Field({
  label,
  hint,
  optional,
  f,
  children,
  htmlFor,
  error,
}: {
  label: string;
  hint?: string;
  optional?: boolean;
  f: F;
  children: ReactNode;
  htmlFor: string;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-semibold text-ink">
        {label}
        <Mark f={f} optional={optional} />
      </label>
      {children}
      {hint && !error && <p className="text-[13px] text-muted">{hint}</p>}
      {error && (
        <p className="text-[13px] font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Mobile number field. Asks for an SMS code only once real SMS is set up; until then it is a plain number box. */
export function OtpField({ f, error, onVerified }: { f: F; error?: string; onVerified?: (mobile: string) => void }) {
  const mode = useFormMode();
  if (mode?.sms) return <SmsMobileField f={f} error={error} onVerified={onVerified} />;
  return (
    <Field label={f.mobile} hint={f.mobileHintManual} f={f} htmlFor="mobile" error={error}>
      <div className="flex gap-2">
        <span className="grid place-items-center rounded-2xl bg-teal-50 px-4 text-teal-800 font-semibold ring-1 ring-line">+91</span>
        <input
          id="mobile"
          name="mobile"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
          pattern="[6-9][0-9]{9}"
          required
          onChange={(e) => {
            e.target.value = e.target.value.replace(/\D/g, "");
          }}
          className={inputCls}
          aria-invalid={!!error}
        />
      </div>
    </Field>
  );
}

function SmsMobileField({ f, error, onVerified }: { f: F; error?: string; onVerified?: (mobile: string) => void }) {
  const [mobile, setMobile] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [demo, setDemo] = useState<string | undefined>();
  const [token, setToken] = useState("");
  const [err, setErr] = useState<ErrorKey | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setErr(null);
      const r = await requestOtpAction(mobile);
      if (!r.ok) return setErr(r.error);
      setSent(true);
      setDemo(r.demoCode);
    });
  const verify = (c: string) =>
    start(async () => {
      setErr(null);
      const r = await verifyOtpAction(mobile, c);
      if (!r.ok) return setErr(r.error);
      setToken(r.token);
      onVerified?.(mobile);
    });

  const shownError = err ? f.errors[err] : error;
  return (
    <div className="space-y-3">
      <Field label={f.mobile} hint={f.mobileHint} f={f} htmlFor="mobile" error={shownError}>
        <div className="flex gap-2">
          <span className="grid place-items-center rounded-2xl bg-teal-50 px-4 text-teal-800 font-semibold ring-1 ring-line">+91</span>
          <input
            id="mobile"
            name="mobile"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            required
            readOnly={!!token}
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
            className={inputCls}
            aria-invalid={!!shownError}
          />
          {!token && (
            <button
              type="button"
              onClick={send}
              disabled={pending || mobile.length !== 10}
              className="shrink-0 rounded-2xl bg-teal-700 px-5 font-semibold text-white disabled:opacity-40 hover:bg-teal-800 transition"
            >
              {sent ? f.resendOtp : f.sendOtp}
            </button>
          )}
        </div>
      </Field>
      {token ? (
        <p className="flex items-center gap-2 text-[15px] font-semibold text-teal-700">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
            <path d="M5 12l5 5 9-10" />
          </svg>
          {f.verified}
        </p>
      ) : (
        sent && (
          <div className="rounded-2xl bg-teal-50 p-4 space-y-3">
            <p className="text-[14px] text-teal-800">{f.otpSent}</p>
            {demo && (
              <p className="text-[14px] rounded-xl bg-gold-100 text-ink px-3 py-2">
                {f.otpDemo} <strong className="tracking-widest">{demo}</strong>
              </p>
            )}
            <label htmlFor="otp" className="block text-[15px] font-semibold">
              {f.otp}
            </label>
            <input
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "");
                setCode(v);
                if (v.length === 6) verify(v);
              }}
              className={`${inputCls} tracking-[0.5em] text-center font-semibold text-xl`}
              aria-describedby="otp-hint"
            />
            <p id="otp-hint" className="text-[13px] text-muted">
              {f.otpHint}
            </p>
          </div>
        )
      )}
      <input type="hidden" name="token" value={token} />
    </div>
  );
}

export function PlaceFields({ f, lang, errors, districtRequired }: { /** Ask for the district in other states too. */ districtRequired?: boolean; f: F; lang: "te" | "en"; errors?: { state?: string; district?: string } }) {
  const [state, setState] = useState<StateCode | "">("");
  const districts = state ? states[state].districts : [];
  return (
    <div className="grid sm:grid-cols-2 gap-5">
      <Field label={f.state} f={f} htmlFor="state" error={errors?.state}>
        <select id="state" name="state" required value={state} onChange={(e) => setState(e.target.value as StateCode)} className={inputCls}>
          <option value="">{f.choose}</option>
          {stateCodes.map((c) => (
            <option key={c} value={c}>
              {states[c][lang]}
            </option>
          ))}
        </select>
      </Field>
      <Field label={f.district} f={f} htmlFor="district" error={errors?.district} optional={state === "OTHER" && !districtRequired}>
        {state === "OTHER" ? (
          <input id="district" name="district" required={districtRequired} className={inputCls} maxLength={80} />
        ) : (
          <select id="district" name="district" required disabled={!state} className={inputCls} defaultValue="">
            <option value="">{f.choose}</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        )}
      </Field>
    </div>
  );
}

/**
 * Submit a form through a server action without React's automatic form reset,
 * so people keep what they typed when the server returns an error.
 */
export function useKeepValuesSubmit(action: (fd: FormData) => void) {
  const [, startTransition] = useTransition();
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}

/**
 * Brings the thank-you message or the first error into view after a form is sent. On a phone the
 * Submit button is far below both, so without this it looks as if nothing happened.
 */
export function useShowResult(state: { ok: boolean } | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!state || !ref.current) return;
    const target = (!state.ok && ref.current.querySelector("[role=alert]")) || ref.current;
    const top = target.getBoundingClientRect().top + window.scrollY - 120; // clear of the fixed header
    window.scrollTo({ top, behavior: "smooth" });
  }, [state]);
  return ref;
}

export function Check({ name, children, required }: { name: string; children: ReactNode; required?: boolean }) {
  return (
    <label className="flex gap-3 items-start text-[15px] leading-relaxed cursor-pointer">
      <input type="checkbox" name={name} required={required} className="mt-1 size-5 shrink-0 accent-teal-700" />
      <span>{children}</span>
    </label>
  );
}

export function Submit({ f, pending: busy }: { f: F; pending?: boolean }) {
  const { pending: formPending } = useFormStatus();
  const pending = busy || formPending;
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-gold-500 px-10 py-4 text-[17px] font-semibold text-teal-950 shadow-[0_10px_30px_-10px_rgba(232,168,36,0.8)] hover:bg-gold-400 disabled:opacity-60 transition"
    >
      {pending ? f.submitting : f.submit}
    </button>
  );
}

/** Hidden honeypot field: real people never fill it. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
      <label>
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export function FormCard({ title, children, ref }: { title?: string; children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="relative rounded-[32px] bg-white p-6 sm:p-10 ring-1 ring-line shadow-xl shadow-teal-900/5">
      {title && <h2 className="font-display text-2xl md:text-3xl font-semibold mb-8">{title}</h2>}
      {children}
    </div>
  );
}

export function Success({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  return (
    <div ref={ref} className="scroll-mt-28 rounded-[32px] bg-teal-800 text-white p-8 sm:p-12 shadow-xl" role="status">
      <span className="grid place-items-center size-14 rounded-2xl bg-gold-500 text-teal-950">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="M5 12l5 5 9-10" />
        </svg>
      </span>
      <h2 className="font-display mt-6 text-3xl md:text-4xl font-semibold">{title}</h2>
      <p className="mt-3 text-teal-100/90 text-lg leading-relaxed">{text}</p>
      {children}
    </div>
  );
}
