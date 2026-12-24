import { useParams } from "react-router";
import { useView } from "@/lib/api";
import { setSubmissionStatus, addSubmissionNote } from "@/actions";
import { SubmissionPage } from "./submissions";

/** One application sent through a form the team built. */
export default function FormSubmission() {
  const { id = "", sid = "" } = useParams();
  const { submission, letterhead } = useView("admin.formSubmission", { id: sid });
  return <SubmissionPage submission={submission} letterhead={letterhead} allHref={`/admin/forms/${id}#applications`} setStatus={setSubmissionStatus} addNote={addSubmissionNote} />;
}
