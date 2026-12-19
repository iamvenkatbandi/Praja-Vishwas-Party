import { useActionState, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { usePage } from "@/lib/page";
import { useView } from "@/lib/api";
import { SiteMeta } from "@/components/Meta";
import { ClosedPanel, Container, PageHero } from "@/components/site/ui";
import { submitAppFormAction, type FormResult } from "@/actions";
import { Check, Field, FormCard, Honeypot, inputCls, Submit, Success, useKeepValuesSubmit } from "@/components/forms/fields";
import type { FormField } from "@/lib/types";

/** A form built in the control room, reached by its own link (/apply/<code>). */
export default function ApplyForm() {
  const { lang, t } = usePage();
  const { slug } = useParams();
  const form = useView("site.appForm", { slug });
  // ?paper=1: a staff member is typing in a filled paper form.
  const [sp] = useSearchParams();
  const paper = sp.get("paper") === "1" && form.staff;
  const [making, setMaking] = useState(false);
  async function paperPdf() {
    setMaking(true);
    try {
      const [{ renderBlankForm }, { canvasesToPdf }, { download, fileSafe }, { A4 }] = await Promise.all([
        import("@/pages/admin/docs/application"),
        import("@/pages/admin/docs/pdf"),
        import("@/pages/admin/docs/canvas"),
        import("@/pages/admin/docs/letterhead"),
      ]);
      const pages = await renderBlankForm(form, form.letterhead, 1);
      download(await canvasesToPdf(pages, A4.mmW, A4.mmH, form.title), `${fileSafe(form.title)} application form.pdf`);
    } finally {
      setMaking(false);
    }
  }
  const f = t.forms;
  const a = t.apply;
  const [state, action, pending] = useActionState<FormResult | null, FormData>(submitAppFormAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  const err = state && !state.ok ? state : null;
  const fe = (name: string) => (err && err.field === name ? f.errors[err.error] : undefined);

  return (
    <>
      <SiteMeta title={form.title} description={form.description.slice(0, 160)} />
      <PageHero kicker={a.kicker} title={form.title} />
      <Container className="py-16 md:py-20 grid lg:grid-cols-[0.8fr_1.2fr] gap-12 items-start">
        <div className="space-y-4 text-lg leading-relaxed text-ink/90 lg:sticky lg:top-28">
          {form.status === "draft" && <p className="rounded-2xl bg-gold-50 ring-1 ring-gold-100 px-4 py-3 text-[15px] font-semibold">{a.preview}</p>}
          {paper && <p className="rounded-2xl bg-teal-50 ring-1 ring-teal-100 px-4 py-3 text-[15px] font-semibold">{a.paperEntry}</p>}
          {form.description.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
          {form.status !== "closed" && !paper && (
            <div className="rounded-2xl bg-white ring-1 ring-line p-5 text-[15px]">
              <p className="font-semibold">{a.paperTitle}</p>
              <p className="mt-1 text-muted">{a.paperText}</p>
              <button type="button" onClick={paperPdf} disabled={making} className="mt-3 inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold text-teal-700 ring-1 ring-teal-600/30 hover:bg-teal-50 disabled:opacity-60">
                {making ? a.paperMaking : a.paperDownload}
              </button>
            </div>
          )}
        </div>
        {form.status === "closed" && !paper ? (
          <ClosedPanel title={a.closedTitle} text={a.closedText} lang={lang} join={t.home.ctaJoin} volunteer={t.home.ctaVolunteer} />
        ) : state?.ok ? (
          <Success title={paper ? a.paperSaved : a.successTitle} text={paper ? `${a.refLabel}: ${state.ref}` : `${a.successText} ${state.ref}.`}>
            {paper && <a href={`?paper=1`} onClick={(e) => { e.preventDefault(); window.location.reload(); }} className="mt-6 inline-block font-semibold text-gold-400 underline">{a.paperNext}</a>}
          </Success>
        ) : (
          <FormCard>
            <form onSubmit={onSubmit} action={action} className="space-y-6" noValidate>
              <Honeypot />
              <input type="hidden" name="form" value={form.slug} />
              {paper && <input type="hidden" name="paper" value="1" />}
              {err && <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3">{f.errors[err.error]}</p>}
              {form.fields.map((q) => <Question key={q.id} q={q} f={f} choose={a.choose} error={fe(`f_${q.id}`)} />)}
              <div className="space-y-2">
                <Check name="consent">{paper ? a.paperConsent : a.consent}</Check>
                {fe("consent") && <p className="text-[13px] font-medium text-red-700" role="alert">{fe("consent")}</p>}
              </div>
              <Submit f={f} pending={pending} />
            </form>
          </FormCard>
        )}
      </Container>
    </>
  );
}

function Question({ q, f, choose, error }: { q: FormField; f: Parameters<typeof Field>[0]["f"]; choose: string; error?: string }) {
  const name = `f_${q.id}`;
  const common = { id: name, name, required: q.required, "aria-invalid": !!error, className: inputCls };
  if (q.type === "radio" || q.type === "checkboxes") {
    return (
      <fieldset className="space-y-3">
        <legend className="flex w-full items-baseline justify-between gap-3 text-[15px] font-semibold text-ink">
          {q.label}
          <span className="text-[12px] font-normal text-muted">{q.required ? f.required : f.optional}</span>
        </legend>
        {q.help && <p className="text-[13px] text-muted">{q.help}</p>}
        <div className="grid sm:grid-cols-2 gap-2">
          {(q.options || []).map((o) => (
            <label key={o} className="flex items-start gap-3 rounded-2xl bg-white ring-1 ring-line px-4 py-3 cursor-pointer has-[:checked]:ring-2 has-[:checked]:ring-teal-600">
              <input type={q.type === "radio" ? "radio" : "checkbox"} name={name} value={o} className="mt-1 size-4 accent-teal-700" />
              <span>{o}</span>
            </label>
          ))}
        </div>
        {error && <p className="text-[13px] font-medium text-red-700" role="alert">{error}</p>}
      </fieldset>
    );
  }
  let input;
  switch (q.type) {
    case "textarea":
      input = <textarea {...common} rows={5} maxLength={5000} />;
      break;
    case "select":
      input = (
        <select {...common} defaultValue="">
          <option value="">{choose}</option>
          {(q.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case "phone":
      input = <input {...common} type="tel" inputMode="tel" autoComplete="tel" maxLength={16} />;
      break;
    case "email":
      input = <input {...common} type="email" autoComplete="email" maxLength={160} />;
      break;
    case "number":
      input = <input {...common} type="number" inputMode="decimal" />;
      break;
    case "date":
      input = <input {...common} type="date" />;
      break;
    case "url":
      input = <input {...common} type="url" placeholder="https://" maxLength={300} />;
      break;
    default:
      input = <input {...common} type="text" maxLength={300} />;
  }
  return (
    <Field label={q.label} hint={q.help} optional={!q.required} f={f} htmlFor={name} error={error}>
      {input}
    </Field>
  );
}
