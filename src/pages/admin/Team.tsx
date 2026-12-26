import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { roleLabels } from "@/lib/roles";
import { toggleTeamMember } from "@/actions";
import { Card, PageHead, btn } from "./ui";
import TeamForm from "./TeamForm";

export default function Team() {
  const { me: u } = useView("admin.panel");
  const { admins, constituencies } = useView("admin.team");
  return (
    <div className="pb-8">
      <AdminTitle title="Team and roles" />
      <PageHead title="Team and roles" sub="Who can use the control room, what they can do, and which area they see." />
      <div className="grid xl:grid-cols-[1.4fr_1fr] gap-5">
        <Card title="People with access">
          <table className="w-full text-sm">
            <thead className="text-left text-xs font-semibold uppercase tracking-wide text-muted"><tr><th className="pb-2">Name</th><th className="pb-2">Role</th><th className="pb-2">Area</th><th></th></tr></thead>
            <tbody className="divide-y divide-line">
              {admins.map((a) => (
                <tr key={a.id} className={a.active ? "" : "opacity-50"}>
                  <td className="py-3"><p className="font-semibold">{a.name}</p><p className="text-muted text-[12px]">{a.email}</p></td>
                  <td>{roleLabels[a.role]}</td>
                  <td>{a.scopeConstituency || a.scopeDistrict || a.scopeZone || a.scopeState || "All"}</td>
                  <td className="text-right">
                    {a.id !== u.id && (
                      <form action={toggleTeamMember}>
                        <input type="hidden" name="id" value={a.id} />
                        <button className={`${btn} ${a.active ? "bg-red-50 text-red-800" : "bg-teal-50"}`}>{a.active ? "Suspend" : "Restore"}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="Invite a team member">
          <TeamForm constituencies={constituencies} />
        </Card>
      </div>
    </div>
  );
}
