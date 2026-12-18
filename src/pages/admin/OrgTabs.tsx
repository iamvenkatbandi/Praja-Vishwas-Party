import { useLocation } from "react-router";
import Link from "@/components/Link";
import { cx } from "./ui";

/** Switches between the party chart and the area units (state to booth). */
export default function OrgTabs() {
  const { pathname } = useLocation();
  const tabs = [
    { href: "/admin/organisation/chart", label: "Party chart", on: pathname.startsWith("/admin/organisation/chart") || pathname.startsWith("/admin/organisation/committees") },
    { href: "/admin/organisation", label: "Area units (state to booth)", on: pathname === "/admin/organisation" },
  ];
  return (
    <nav aria-label="Organisation views" className="mb-6 flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={cx("-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors", t.on ? "border-teal-700 text-teal-800" : "border-transparent text-muted hover:text-ink")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
