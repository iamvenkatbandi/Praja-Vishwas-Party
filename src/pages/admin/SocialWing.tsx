import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import SocialMap from "./SocialMap";
import { SocialTabs } from "./socialParts";
import { PageHead } from "./ui";

/** The Social Media Wing's organisation map, where its teams are added and people are appointed. */
export default function SocialWing() {
  const data = useView("admin.socialwing");
  return (
    <div className="pb-8">
      <AdminTitle title="Team map | Social Media Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Social Media Wing</span>
      </nav>
      <PageHead title="Social Media Wing" sub="Every level from the state to the village: its accounts and jobs. Add teams at each level and appoint people to them." />
      <SocialTabs />
      <SocialMap data={data} />
    </div>
  );
}
