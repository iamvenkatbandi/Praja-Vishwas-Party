import type { ReactNode } from "react";
import type { GrievanceStatus } from "@/lib/types";
import Link from "@/components/Link";

/** Joins class names, skipping empty ones. */
export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

export function PageHead({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-600">{eyebrow}</p>}
        <h1 className="font-display text-2xl font-semibold text-ink md:text-3xl">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A white panel with an optional title bar, like the Scripta House control room. */
export function Card({ children, className = "", title, actions, bodyClassName = "" }: { children: ReactNode; className?: string; title?: ReactNode; actions?: ReactNode; bodyClassName?: string }) {
  return (
    <section className={cx("min-w-0 rounded-lg border border-line bg-white", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          {title && <h2 className="font-display text-base font-semibold text-ink">{title}</h2>}
          {actions}
        </header>
      )}
      <div className={cx("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, icon, tone = "default" }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: "default" | "dark" }) {
  const dark = tone === "dark";
  return (
    <div className={cx("h-full min-w-0 rounded-lg border p-4 sm:p-5", dark ? "border-teal-900 bg-teal-900 text-white" : "border-line bg-white")}>
      <div className="flex items-start justify-between gap-3">
        <p className={cx("text-xs font-medium uppercase tracking-wider", dark ? "text-gold-400" : "text-muted")}>{label}</p>
        {icon && <span className={cx("rounded-md p-1.5", dark ? "bg-white/10 text-gold-400" : "bg-teal-50 text-teal-700")}>{icon}</span>}
      </div>
      <p className={cx("mt-3 truncate font-display text-2xl font-semibold tabular-nums", dark ? "text-white" : "text-ink")}>{value}</p>
      {hint && <p className={cx("mt-1 text-xs", dark ? "text-white/60" : "text-muted")}>{hint}</p>}
    </div>
  );
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full bg-teal-700 font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials}
    </span>
  );
}

const statusStyles: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  verified: "bg-green-50 text-green-700 border-green-200",
  needs_info: "bg-orange-50 text-orange-700 border-orange-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  new: "bg-blue-50 text-blue-700 border-blue-200",
  replied: "bg-green-50 text-green-700 border-green-200",
  closed: "bg-gray-50 text-gray-600 border-gray-200",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return (
    <span className={cx("inline-flex h-6 items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-medium capitalize", statusStyles[value] || "border-gray-200 bg-gray-50 text-gray-600")}>
      {label || value.replace("_", " ")}
    </span>
  );
}

/** Base button. Pages add a colour, e.g. `${btn} ${primary}`. */
export const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
export const primary = "bg-teal-800 text-white hover:bg-teal-900";
export const secondary = "border border-line bg-white text-ink hover:bg-teal-50";
export const input = "min-h-10 rounded-md border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";

/** Table pieces, so every list looks the same. */
export const table = {
  wrap: "overflow-x-auto rounded-lg border border-line bg-white",
  table: "w-full text-sm",
  head: "border-b border-line bg-surface text-left text-xs font-semibold uppercase tracking-wide text-muted",
  th: "px-4 py-3",
  body: "divide-y divide-line",
  row: "transition-colors hover:bg-teal-50/40",
  td: "px-4 py-3",
};

export function fmtDate(iso?: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

export const grvBadge: Record<GrievanceStatus, string> = { new: "new", in_review: "pending", forwarded: "needs_info", resolved: "verified", closed: "closed" };

/** The member who invited someone. People outside the viewer's area show by number only. */
export function ReferredBy({ by }: { by: { id?: string; name?: string; memberNo: string } | null }) {
  if (!by) return <span className="text-muted">—</span>;
  if (!by.id) return <span className="text-muted" title="This member is outside your area">{by.memberNo}</span>;
  return (
    <>
      <Link href={`/admin/members/${by.id}`} className="font-medium text-teal-800 hover:underline">{by.name}</Link>
      <span className="block text-[12px] text-muted">{by.memberNo}</span>
    </>
  );
}

/** Shows whether a mobile number has been confirmed (SMS code or a coordinator), with a WhatsApp link to confirm it. */
export function MobileStatus({ mobile, verified }: { mobile: string; verified?: boolean }) {
  if (verified) return <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-[12px] font-medium text-teal-800">confirmed</span>;
  return (
    <span className="ml-2 inline-flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[12px] font-medium text-ink" title="Confirm this number on WhatsApp or a call before verifying">not confirmed</span>
      <a href={`https://wa.me/91${mobile}`} target="_blank" rel="noopener noreferrer" className="text-[12px] font-semibold text-teal-700 underline">WhatsApp</a>
    </span>
  );
}
