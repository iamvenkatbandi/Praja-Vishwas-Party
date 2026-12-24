import { useActionState } from "react";
import { useSearchParams } from "react-router";
import { usePage } from "@/lib/page";
import { useFormMode } from "@/lib/form-mode";
import { SiteMeta } from "@/components/Meta";
import { Container, PageHero } from "@/components/site/ui";
import PhotoField from "@/components/forms/PhotoField";
import { Field, FormCard, inputCls, Submit, Success, useKeepValuesSubmit, useShowResult } from "@/components/forms/fields";
import { submitPhotoAction, type PhotoResult } from "@/actions";

/** People who are already members add or change their photo here. The team checks it before it is used. */
export default function Photo() {
  const { lang, t } = usePage();
  const v = t.photo;
  const f = t.forms;
  const [sp] = useSearchParams();
  const mode = useFormMode();
  const [state, action, pending] = useActionState<PhotoResult | null, FormData>(submitPhotoAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  const formRef = useShowResult(state);
  const err = state && !state.ok ? state : null;
  return (
    <>
      <SiteMeta title={v.kicker} description={v.lead} />
      <PageHero kicker={v.kicker} title={v.title} lead={v.lead} />
      <Container className="py-16">
        <div className="mx-auto max-w-3xl">
          {state?.ok ? (
            <Success title={v.doneTitle} text={v.doneText} />
          ) : mode?.photos === false ? (
            <FormCard><p className="text-lg">{f.errors.photoOff}</p></FormCard>
          ) : (
            <FormCard title={v.formTitle} ref={formRef}>
              <form onSubmit={onSubmit} action={action} className="space-y-6">
                {err && err.field !== "photo" && <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3 text-[15px]">{f.errors[err.error]}</p>}
                <Field label={t.join.memberNo} hint={t.invite.memberNoHint} f={f} htmlFor="memberNo">
                  <input id="memberNo" name="memberNo" required defaultValue={sp.get("no") || ""} maxLength={20} placeholder="PVP-AP-000001" autoCapitalize="characters" className={`${inputCls} uppercase`} />
                </Field>
                <Field label={f.mobile} hint={t.invite.mobileHint} f={f} htmlFor="mobile">
                  <input id="mobile" name="mobile" required inputMode="numeric" autoComplete="tel-national" maxLength={14} className={inputCls} />
                </Field>
                <fieldset className="space-y-3">
                  <legend className="text-[15px] font-semibold">{v.label}</legend>
                  <p className="text-[13px] text-muted">{v.hint}</p>
                  <PhotoField t={v} consent={v.consent} error={err?.field === "photo" ? f.errors[err.error] : undefined} />
                </fieldset>
                <Submit f={{ ...f, submit: v.send }} pending={pending} />
                <p className="text-[15px] text-muted">
                  {t.invite.notMember}{" "}
                  <a href={`/${lang}/join`} className="font-semibold text-teal-700 underline">{t.nav.join}</a>
                </p>
              </form>
            </FormCard>
          )}
        </div>
      </Container>
    </>
  );
}
