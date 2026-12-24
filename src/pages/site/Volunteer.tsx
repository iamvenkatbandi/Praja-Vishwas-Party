import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { Container, PageHero } from "@/components/site/ui";
import MemberForm from "@/components/forms/MemberForm";

export default function Volunteer() {
  const { lang, t } = usePage();
  return (
    <>
      <SiteMeta title={t.volunteer.kicker} description={t.volunteer.lead} />
      <PageHero kicker={t.volunteer.kicker} title={t.volunteer.title} lead={t.volunteer.lead} />
      <Container className="py-20 max-w-4xl">
        <MemberForm kind="volunteer" lang={lang} t={{ forms: t.forms, join: t.join, photo: t.photo }} successTitle={t.volunteer.successTitle} successText={t.volunteer.successText} applicationLabel={t.apply.refLabel} />
      </Container>
    </>
  );
}
