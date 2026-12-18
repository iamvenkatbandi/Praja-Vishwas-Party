import type { ReactNode } from "react";
import type { GrievanceStatus } from "@/lib/types";

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-6 lg:px-10 pt-8 pb-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Card({ children, className = "", title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <section className={`rounded-2xl bg-white ring-1 ring-line p-5 ${className}`}>
      {title && <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-muted mb-4">{title}</h2>}
      {children}
    </section>
  );
}

const statusStyles: Record<string, string> = {
  pending: "bg-gold-100 text-gold-600",
  verified: "bg-teal-100 text-teal-800",
  needs_info: "bg-orange-100 text-orange-800",
  rejected: "bg-red-100 text-red-800",
  new: "bg-gold-100 text-gold-600",
  replied: "bg-teal-100 text-teal-800",
  closed: "bg-gray-100 text-gray-700",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${statusStyles[value] || "bg-gray-100 text-gray-700"}`}>{label || value.replace("_", " ")}</span>;
}

export const btn = "rounded-xl px-3.5 py-2 text-sm font-semibold transition disabled:opacity-50";
export const input = "rounded-xl bg-white px-3.5 py-2.5 text-sm ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-teal-600";

export function fmtDate(iso?: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

export const grvBadge: Record<GrievanceStatus, string> = { new: "new", in_review: "pending", forwarded: "needs_info", resolved: "verified", closed: "closed" };
