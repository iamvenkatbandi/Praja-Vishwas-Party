import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import {
  Activity, BriefcaseBusiness, Cake, Globe, IdCard, FileText, Footprints, GraduationCap, BadgeCheck, CalendarDays, ChevronDown, ChevronsLeft, ChevronsRight, ClipboardList, ExternalLink,
  HandHeart, HardHat, HeartHandshake, LayoutDashboard, LifeBuoy, LogOut, Mail, Menu, Clapperboard, MessagesSquare, Network, Newspaper, Search, Share, Share2, ShieldCheck, SearchCheck, BookOpenText, PenLine, Presentation, Scale, Sparkles, Sprout, Stethoscope, Store, Users, X,
  School, type LucideIcon,
} from "lucide-react";
import Image from "@/components/Image";
import Boundary from "@/components/Boundary";
import { useView } from "@/lib/api";
import { can } from "@/lib/roles";
import { logoutAction } from "@/actions";
import NavLink from "./NavLink";
import { Avatar, PageHead, cx } from "./ui";

type Item = { href: string; label: string; icon: LucideIcon; group: string; show: boolean; badge?: number };

export default function Panel() {
  const { me: u, roleLabel, counts, chatUnread } = useView("admin.panel");
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => typeof localStorage !== "undefined" && localStorage.getItem("pvp.admin.sidebar") === "collapsed");
  // The mobile menu is open only on the page where it was opened, so it closes itself on navigation.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const mobileOpen = menuPath === pathname;
  const setMobileOpen = (open: boolean) => setMenuPath(open ? pathname : null);
  const [q, setQ] = useState("");

  useEffect(() => localStorage.setItem("pvp.admin.sidebar", collapsed ? "collapsed" : "open"), [collapsed]);

  const items = ([
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, group: "Overview", show: true },
    { href: "/admin/team-room", label: "Team room", icon: MessagesSquare, group: "Overview", show: can.teamRoom(), badge: chatUnread },
    { href: "/admin/members", label: "Members", icon: Users, group: "People", show: can.seeMembers(u) },
    { href: "/admin/referrals", label: "Referrals", icon: Share2, group: "People", show: can.seeMembers(u) },
    { href: "/admin/verification", label: "Verification desk", icon: BadgeCheck, group: "People", show: can.verify(u), badge: counts.pending },
    { href: "/admin/forms", label: "Application forms", icon: ClipboardList, group: "People", show: can.seeApplicants(u) },
    { href: "/admin/volunteers", label: "Volunteers", icon: HandHeart, group: "People", show: can.manageVolunteers(u), badge: counts.vols },
    { href: "/admin/skills", label: "Skills directory", icon: Sparkles, group: "People", show: can.seeSkills(u), badge: counts.skills },
    { href: "/admin/organisation", label: "Party Chart", icon: Network, group: "Party work", show: can.seeOrg(u) },
    { href: "/admin/activity", label: "Activity", icon: Footprints, group: "Party work", show: can.seeActivity(u), badge: counts.work },
    { href: "/admin/events", label: "Events", icon: CalendarDays, group: "Party work", show: can.manageEvents(u) },
    { href: "/admin/grievances", label: "Grievance desk", icon: LifeBuoy, group: "Party work", show: can.grievances(u), badge: counts.grv },
    { href: "/admin/legal-wing", label: "Legal Wing", icon: Scale, group: "Wings", show: can.legal(u) || can.legalNumbers(u) || can.legalCosts(u), badge: counts.legal },
    { href: "/admin/social-media-wing", label: "Social Media Wing", icon: Share, group: "Wings", show: can.social(u), badge: counts.social },
    { href: "/admin/farmers-wing", label: "Farmers Wing", icon: Sprout, group: "Wings", show: can.farmers(u) || can.farmersNumbers(u), badge: counts.farmers },
    { href: "/admin/students-wing", label: "Students Wing", icon: GraduationCap, group: "Wings", show: can.students(u) || can.studentsNumbers(u), badge: counts.students },
    { href: "/admin/youth-wing", label: "Youth Wing", icon: BriefcaseBusiness, group: "Wings", show: can.youth(u) || can.youthNumbers(u), badge: counts.youth },
    { href: "/admin/professionals-wing", label: "Professionals Wing", icon: Stethoscope, group: "Wings", show: can.professionals(u) || can.professionalsNumbers(u), badge: counts.professionals },
    { href: "/admin/womens-wing", label: "Women's Wing", icon: HeartHandshake, group: "Wings", show: can.women(u) || can.womenNumbers(u), badge: counts.women },
    { href: "/admin/workers-wing", label: "Workers' Wing", icon: HardHat, group: "Wings", show: can.workers(u) || can.workersNumbers(u), badge: counts.workers },
    { href: "/admin/traders-wing", label: "Traders' Wing", icon: Store, group: "Wings", show: can.traders(u) || can.tradersNumbers(u), badge: counts.traders },
    { href: "/admin/research", label: "Research", icon: BookOpenText, group: "Outreach", show: can.seeResearch(u), badge: counts.research },
    { href: "/admin/courses", label: "Courses", icon: School, group: "Outreach", show: can.courses(u) },
    { href: "/admin/scripts", label: "Scripts", icon: PenLine, group: "Outreach", show: can.writeScripts(u), badge: counts.scripts },
    { href: "/admin/presentations", label: "Presentation Maker", icon: Presentation, group: "Outreach", show: true },
    { href: "/admin/birthday-wishes", label: "Birthday wishes", icon: Cake, group: "Outreach", show: true },
    { href: "/admin/fact-checks", label: "Fact check desk", icon: SearchCheck, group: "Outreach", show: can.factCheck(u), badge: counts.facts },
    { href: "/admin/news", label: "News", icon: Newspaper, group: "Outreach", show: can.editContent(u) },
    { href: "/admin/website-content", label: "Website content", icon: Globe, group: "Outreach", show: can.editContent(u) },
    { href: "/admin/video-studio", label: "Video studio", icon: Clapperboard, group: "Outreach", show: can.makeVideos(u) },
    { href: "/admin/messages", label: "Messages", icon: Mail, group: "Outreach", show: can.seeMessages(u), badge: counts.msgs },
    { href: "/admin/membership-card", label: "Membership card", icon: IdCard, group: "Documents", show: can.memberCards(u) },
    { href: "/admin/letterheads", label: "Letterheads", icon: FileText, group: "Documents", show: can.letters(u) },
    { href: "/admin/team", label: "Team and roles", icon: ShieldCheck, group: "System", show: can.manageTeam(u) },
    { href: "/admin/audit", label: "Audit log", icon: Activity, group: "System", show: can.seeAudit(u) },
  ] satisfies Item[]).filter((i) => i.show) as Item[];
  const groups = Array.from(new Set(items.map((i) => i.group)));
  const scope = u.scopeConstituency ? `${u.scopeConstituency}, ${u.scopeDistrict}` : u.scopeDistrict ? `${u.scopeDistrict}, ${u.scopeState}` : u.scopeState || "All areas";
  const fullBleed = pathname.startsWith("/admin/team-room");

  const sidebar = (mobile: boolean) => {
    const slim = collapsed && !mobile;
    return (
      <div className="flex h-full flex-col bg-teal-950 text-white">
        <div className={cx("flex h-16 shrink-0 items-center gap-2.5 border-b border-white/10 px-4", slim && "justify-center px-2")}>
          <Image src="/brand/mark.png" alt="" width={32} height={32} className="h-8 w-8 rounded-md bg-white p-0.5" />
          {!slim && (
            <div className="leading-tight">
              <p className="font-display text-sm font-bold tracking-wide">PRAJA VISHWAS</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-gold-400">Control room</p>
            </div>
          )}
          {mobile && (
            <button onClick={() => setMobileOpen(false)} className="ml-auto rounded-md p-1 text-white/70 hover:bg-white/10" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <nav aria-label="Control room" className="flex-1 overflow-y-auto px-2 py-4">
          {groups.map((g) => (
            <div key={g} className="mb-4">
              {!slim && <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">{g}</p>}
              {items.filter((i) => i.group === g).map((i) => (
                <NavLink key={i.href} href={i.href} also={i.href === "/admin/organisation" && !can.social(u) ? "/admin/social-media-wing/map" : undefined} icon={i.icon} badge={i.badge} slim={slim}>
                  {i.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        {!mobile && (
          <button onClick={() => setCollapsed((c) => !c)} className="flex items-center gap-2 border-t border-white/10 px-4 py-3 text-xs text-white/60 hover:text-white">
            {collapsed ? <ChevronsRight className="mx-auto h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-surface">
      <aside className={cx("fixed inset-y-0 left-0 z-40 hidden transition-all lg:block print:hidden", collapsed ? "w-[68px]" : "w-64")}>{sidebar(false)}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-teal-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72">{sidebar(true)}</aside>
        </div>
      )}

      <div className={cx("flex min-w-0 flex-1 flex-col transition-all print:pl-0", collapsed ? "lg:pl-[68px]" : "lg:pl-64")}>
        <header className="sticky top-0 z-30 flex print:hidden h-16 shrink-0 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur md:px-6">
          <button onClick={() => setMobileOpen(true)} className="rounded-md p-2 text-ink hover:bg-teal-50 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          {can.seeMembers(u) && (
            <form
              role="search"
              className="relative hidden max-w-md flex-1 sm:block"
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/admin/members${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search members"
                placeholder="Search members by name, mobile, member no…"
                className="h-10 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </form>
          )}
          <div className="ml-auto flex items-center gap-1">
            <UserMenu name={u.name} role={roleLabel} scope={scope} />
          </div>
        </header>
        <main className={cx("flex-1", !fullBleed && "px-4 py-6 md:px-8 md:py-8")}>
          <Boundary notFound={<PageHead title="Not found" sub="That record does not exist, or it is outside your area." />}>
            <Outlet />
          </Boundary>
        </main>
      </div>
    </div>
  );
}

function UserMenu({ name, role, scope }: { name: string; role: string; scope: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const item = "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-teal-50";
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex items-center gap-2 rounded-md p-1 pr-2 hover:bg-teal-50">
        <Avatar name={name} />
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-[160px] truncate text-sm font-medium text-ink">{name}</span>
          <span className="block text-[11px] text-muted">{role}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-muted md:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-60 rounded-lg border border-line bg-white p-1.5 shadow-lg">
          <div className="border-b border-line px-3 pb-2.5 pt-1.5">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            <p className="text-xs text-muted">{role} · {scope}</p>
          </div>
          <div className="pt-1.5">
            <a href="/" target="_blank" rel="noopener" className={item} role="menuitem"><ExternalLink className="h-4 w-4 text-muted" /> View website</a>
            <form action={logoutAction}>
              <button className={`${item} text-red-700 hover:bg-red-50`} role="menuitem"><LogOut className="h-4 w-4" /> Sign out</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
