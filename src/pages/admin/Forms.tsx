import { FilePlus2 } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { Badge, Card, PageHead, btn, fmtDate, primary, table } from "./ui";
import JoinBoxes from "./JoinBoxes";
import { CopyLink, formLink, statusLabel, statusTone } from "./formParts";

/** Application forms the team builds for any role. Each has its own link while it is published. */
export default function Forms() {
  const { forms, canManage, joinOptional, joinOrder } = useView("admin.forms");
  return (
    <div className="pb-8">
      <AdminTitle title="Application forms" />
      <PageHead
        title="Application forms"
        sub="Make a separate application form for any role, choose its questions, and publish it to get a link you can share. Turn it off when you have enough applications. Volunteer applications are kept under Volunteers."
        actions={canManage && <Link href="/admin/forms/new" className={`${btn} ${primary}`}><FilePlus2 className="size-4" />New application form</Link>}
      />
      <JoinBoxes optional={joinOptional} order={joinOrder} canManage={canManage} />
      <Card title={`Forms (${forms.length})`}>
        {forms.length ? (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.head}>
                <tr>{["Form", "Status", "Applications", "Link", "Last changed"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr>
              </thead>
              <tbody className={table.body}>
                {forms.map((f) => (
                  <tr key={f.id} className={table.row}>
                    <td className={table.td}>
                      <Link href={`/admin/forms/${f.id}`} className="font-semibold text-teal-800 hover:underline">{f.title}</Link>
                      <span className="block text-[12px] text-muted">{f.questions} question{f.questions === 1 ? "" : "s"}</span>
                    </td>
                    <td className={table.td}><Badge value={statusTone[f.status]} label={statusLabel[f.status]} /></td>
                    <td className={table.td}>
                      <Link href={`/admin/forms/${f.id}#applications`} className="font-semibold text-teal-800 hover:underline">{f.applications}</Link>
                      {f.unread > 0 && <span className="ml-2 rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-gold-600">{f.unread} new</span>}
                    </td>
                    <td className={table.td}>{f.status === "published" ? <CopyLink url={formLink(f.slug)} compact /> : <span className="text-muted text-sm">{f.status === "draft" ? "Publish to get a link" : "Off"}</span>}</td>
                    <td className={`${table.td} text-muted`}>{fmtDate(f.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted">No application forms yet.{canManage && " Press New application form to make the first one, for example for a District Coordinator or a Media Volunteer."}</p>
        )}
      </Card>
    </div>
  );
}
