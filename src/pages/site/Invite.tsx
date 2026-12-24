import { useActionState } from "react";
import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { Container, PageHero } from "@/components/site/ui";
import ShareLink from "@/components/site/ShareLink";
import { Field, FormCard, inputCls, Submit, Success, useKeepValuesSubmit } from "@/components/forms/fields";
import { lookupReferralAction, type ReferralLookup } from "@/actions";

/** Members get their referral link again here, and see how many people joined through it. */
export default function Invite() {
  const { lang, t } = usePage();
  const v = t.invite;
  const f = t.forms;
  const [state, action, pending] = useActionState<ReferralLookup | null, FormData>(lookupReferralAction, null);
  const onSubmit = useKeepValuesSubmit(action);
  return (
    <>
      <SiteMeta title={v.kicker} description={v.lead} />
      <PageHero kicker={v.kicker} title={v.title} lead={v.lead} />
      <Container className="py-16">
        <div className="mx-auto max-w-3xl">
        {state?.ok ? (
          <Success title={v.yourLink} text={v.yourLinkText}>
            <ShareLink code={state.code} message={v.shareMessage} t={t.join} />
            <dl className="mt-8 grid grid-cols-2 gap-4">
              {([[v.joined, state.joined], [v.verified, state.verified]] as const).map(([label, n]) => (
                <div key={label} className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15">
                  <dt className="text-[14px] text-teal-100/85">{label}</dt>
                  <dd className="font-display mt-1 text-4xl font-semibold tabular-nums">{n}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-[14px] text-teal-100/75">{v.privacy}</p>
          </Success>
        ) : (
          <FormCard title={v.formTitle}>
            <form onSubmit={onSubmit} action={action} className="space-y-6">
              {state && !state.ok && <p role="alert" className="rounded-2xl bg-red-50 text-red-800 px-4 py-3 text-[15px]">{f.errors[state.error]}</p>}
              <Field label={t.join.memberNo} hint={v.memberNoHint} f={f} htmlFor="memberNo">
                <input id="memberNo" name="memberNo" required maxLength={20} placeholder="PVP-AP-000001" autoCapitalize="characters" className={`${inputCls} uppercase`} />
              </Field>
              <Field label={f.mobile} hint={v.mobileHint} f={f} htmlFor="mobile">
                <input id="mobile" name="mobile" required inputMode="numeric" autoComplete="tel-national" maxLength={14} className={inputCls} />
              </Field>
              <Submit f={{ ...f, submit: v.show }} pending={pending} />
              <p className="text-[15px] text-muted">
                {v.notMember}{" "}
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
