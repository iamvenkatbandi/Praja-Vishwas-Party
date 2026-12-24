import { useParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { acceptVolunteer, addVolunteerAppNote, setVolunteerAppStatus } from "@/actions";
import { SubmissionPage, SubmissionsCard } from "./submissions";
import { Card, MobileStatus, PageHead, btn, cx, primary, secondary } from "./ui";

/** Every volunteer application, each with its PDF. */
export function VolunteerApplications() {
  const { submissions, letterhead } = useView("admin.volunteerApps");
  return (
    <div className="pb-8">
      <AdminTitle title="Volunteer applications" />
      <PageHead
        eyebrow="Volunteers"
        title="Volunteer applications"
        sub="Every application sent through the Volunteer page of the website, kept as a form you can download as a PDF."
        actions={<Link href="/admin/volunteers" className={cx(btn, secondary)}>All volunteers</Link>}
      />
      <SubmissionsCard submissions={submissions} letterhead={letterhead} title="Volunteer" hrefOf={(s) => `/admin/volunteers/applications/${s.id}`} empty="No volunteer applications yet." />
    </div>
  );
}

export function VolunteerApplication() {
  const { id = "" } = useParams();
  const { submission, member: m, letterhead } = useView("admin.volunteerApp", { id });
  return (
    <SubmissionPage submission={submission} letterhead={letterhead} allHref="/admin/volunteers/applications" setStatus={setVolunteerAppStatus} addNote={addVolunteerAppNote}>
      {m && (
        <Card title="Member record">
          <p className="text-sm">
            <Link href={`/admin/members/${m.id}`} className="font-semibold text-teal-800 hover:underline">{m.name}</Link> · {m.memberNo}
          </p>
          <p className="mt-1 text-sm">{m.mobile}<MobileStatus mobile={m.mobile} verified={m.mobileVerified} /></p>
          {!m.volunteer && (
            <form action={acceptVolunteer} className="mt-4 space-y-3">
              <input type="hidden" name="id" value={submission.id} />
              <p className="text-sm text-muted">This number already belongs to a member. Call or WhatsApp them to confirm that they sent this application, then add them to the volunteers.</p>
              <button className={cx(btn, primary)}>Add to volunteers</button>
            </form>
          )}
        </Card>
      )}
    </SubmissionPage>
  );
}
