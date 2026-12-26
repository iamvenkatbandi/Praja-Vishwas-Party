import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { MainParty } from "./SocialMap";
import { PageHead } from "./ui";

/** The Social Media and Technology (IT) Team, a department: the main party's accounts and the teams that run them. */
export default function ItTeam() {
  const data = useView("admin.socialwing");
  const name = "Social Media and Technology (IT) Team";
  return (
    <div className="pb-8">
      <AdminTitle title={name} />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">{name}</span>
      </nav>
      <PageHead eyebrow="Department" title={name} sub="Runs the main party's social media accounts, the website, the membership system and member data." />
      <MainParty data={data} />
      <p className="mt-4 text-sm text-muted">
        Accounts from state to village are run by the <Link href="/admin/social-media-wing/map" className="font-semibold text-teal-700 hover:text-teal-900">Social Media Wing</Link>.
      </p>
    </div>
  );
}
