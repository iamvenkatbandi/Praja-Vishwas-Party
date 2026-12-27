import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import Link from "@/components/Link";
import { usePathname } from "@/lib/nav";
import { cx } from "./ui";

export default function NavLink({ href, children, badge, icon: Icon, slim, also }: { href: string; children: ReactNode; badge?: number; icon: LucideIcon; slim?: boolean; /** One more page that belongs to this link. */ also?: string }) {
  const path = usePathname();
  // The IT Team and the wings with their own page open from the Party Chart, so that stays marked in the sidebar.
  const at = [also, "/admin/it-team", "/admin/it-wing", "/admin/professionals-wing", "/admin/womens-wing", "/admin/workers-wing", "/admin/traders-wing"].includes(path) ? "/admin/organisation" : path;
  const active = href === "/admin" ? at === "/admin" : at === href || at.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      title={slim ? String(children) : undefined}
      aria-current={active ? "page" : undefined}
      className={cx(
        "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
        slim && "justify-center px-0",
        active ? "bg-white/10 font-medium text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
      )}
    >
      {active && <span className="absolute left-0 top-1.5 h-[calc(100%-12px)] w-0.5 rounded bg-gold-400" />}
      <Icon className="h-4 w-4 shrink-0" />
      {!slim && <span className="truncate">{children}</span>}
      {!!badge &&
        (slim ? (
          <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-gold-400" />
        ) : (
          <span className="ml-auto min-w-[20px] rounded-full bg-gold-500 px-1.5 text-center text-[11px] font-bold leading-5 text-teal-950">{badge > 99 ? "99+" : badge}</span>
        ))}
    </Link>
  );
}
