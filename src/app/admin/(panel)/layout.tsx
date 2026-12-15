import Image from "next/image";
import Link from "next/link";
import { requireAdmin, roleLabels, can, inScope } from "@/lib/auth";
import { read } from "@/lib/db";
import { unreadTotal } from "@/lib/chat";
import { logoutAction } from "../actions";
import NavLink from "./NavLink";

export default async function Panel({ children }: LayoutProps<"/admin">) {
  const u = await requireAdmin();
  const counts = await read((db) => ({
    pending: db.members.filter((m) => m.status === "pending").length,
    apps: db.applications.filter((a) => a.stage === "applied").length,
    msgs: db.messages.filter((m) => m.status === "new").length,
    grv: db.grievances.filter((g) => g.status === "new" && inScope(u, g)).length,
  }));
  const chatUnread = await unreadTotal(u);
  const items = [
    { href: "/admin", label: "Dashboard", show: true },
    { href: "/admin/members", label: "Members", show: can.seeMembers(u) },
    { href: "/admin/verification", label: "Verification desk", show: can.verify(u), badge: counts.pending },
    { href: "/admin/founders", label: "Founding members", show: can.verify(u) },
    { href: "/admin/applicants", label: "Core team hiring", show: can.seeApplicants(u), badge: counts.apps },
    { href: "/admin/team-room", label: "Team room", show: can.teamRoom(), badge: chatUnread },
    { href: "/admin/organisation", label: "Organisation", show: can.seeOrg(u) },
    { href: "/admin/events", label: "Events", show: can.manageEvents(u) },
    { href: "/admin/volunteers", label: "Volunteers", show: can.manageVolunteers(u) },
    { href: "/admin/grievances", label: "Grievance desk", show: can.grievances(u), badge: counts.grv },
    { href: "/admin/content", label: "News and content", show: can.editContent(u) },
    { href: "/admin/messages", label: "Messages", show: can.seeMessages(u), badge: counts.msgs },
    { href: "/admin/team", label: "Team and roles", show: can.manageTeam(u) },
    { href: "/admin/audit", label: "Audit log", show: can.seeAudit(u) },
  ].filter((i) => i.show);
  const scope = u.scopeDistrict ? `${u.scopeDistrict}, ${u.scopeState}` : u.scopeState || "All areas";
  return (
    <div className="lg:grid lg:grid-cols-[260px_1fr] min-h-screen">
      <aside className="bg-teal-950 text-teal-100 lg:sticky lg:top-0 lg:h-screen flex flex-col">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <Image src="/brand/mark.png" alt="" width={36} height={36} className="rounded-lg" />
          <div className="leading-tight">
            <p className="font-display text-white font-semibold">PVP Control room</p>
            <p className="text-[12px] text-teal-100/60">Proposed party</p>
          </div>
        </div>
        <nav aria-label="Control room" className="flex lg:flex-col gap-1 p-3 overflow-x-auto lg:overflow-y-auto">
          {items.map((i) => (
            <NavLink key={i.href} href={i.href} badge={i.badge}>
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden lg:block p-5 border-t border-white/10 text-sm">
          <p className="text-white font-semibold">{u.name}</p>
          <p className="text-teal-100/70">{roleLabels[u.role]}</p>
          <p className="text-teal-100/50 text-[12px]">{scope}</p>
          <div className="mt-4 flex gap-3">
            <Link href="/" className="text-teal-100/80 hover:text-white">Website</Link>
            <form action={logoutAction}>
              <button className="text-gold-400 hover:text-gold-500 font-semibold">Sign out</button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
