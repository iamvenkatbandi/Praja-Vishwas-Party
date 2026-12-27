import { useEffect, useState, type ReactNode } from "react";
import { Phone } from "lucide-react";
import Link from "@/components/Link";
import type { LegalResult } from "@/actions";
import { queryClient, useView } from "@/lib/api";
import { daysTo, legalFund, type Clock } from "@/lib/legal";
import { usePathname } from "@/lib/nav";
import { states } from "@/lib/places";
import { can } from "@/lib/roles";
import { btn, cx, primary, secondary } from "./ui";
import { NOT_SAVED, fmtDay } from "./deskWords";

/* Pieces shared by the Legal Wing pages. */

export const LEGAL = "/admin/legal-wing";

/** The Legal Wing's tabs. Each person sees only the ones their role may open. */
export function LegalTabs() {
  const { me: u } = useView("admin.panel");
  const path = usePathname();
  const work = can.legal(u);
  const tabs = [
    { href: LEGAL, label: "Today", show: work || can.legalNumbers(u) },
    { href: `${LEGAL}/calls`, label: "Help calls", show: work },
    { href: `${LEGAL}/cases`, label: "Cases", show: work },
    { href: `${LEGAL}/elections`, label: "Elections", show: work },
    { href: `${LEGAL}/filings`, label: "Notices and filings", show: work },
    { href: `${LEGAL}/costs`, label: "Costs", show: legalFund(u) },
    { href: `${LEGAL}/papers`, label: "Ready papers", show: work },
    { href: `${LEGAL}/lawyers`, label: u.role === "lawyer" ? "My details" : "Lawyers", show: work },
    { href: `${LEGAL}/report`, label: "Weekly report", show: u.role === "founder" || u.role === "legal_head" },
    { href: `${LEGAL}/map`, label: "Team map", show: can.seeOrg(u) },
  ].filter((t) => t.show);
  if (tabs.length < 2) return null;
  return (
    <nav aria-label="Legal Wing" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => {
        const on = t.href === LEGAL ? path === LEGAL : path.startsWith(t.href);
        return <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm", on ? "border-teal-700 font-semibold text-teal-900" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>;
      })}
    </nav>
  );
}

/** The time now, moving on every half minute. With `reload`, the named page data is fetched again too. */
export function useNow(reload?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => {
      setNow(Date.now());
      if (reload && document.visibilityState === "visible") queryClient.invalidateQueries({ queryKey: [reload] });
    }, 30_000);
    return () => clearInterval(t);
  }, [reload]);
  return now;
}

/**
 * A form that keeps what was typed when it could not be saved, and says why.
 * After saving it is emptied, unless `keep` is set.
 */
export function ActForm({ run, hidden = {}, children, button, tone = "primary", ask, keep, onDone, className, extra }: {
  run: (fd: FormData) => Promise<LegalResult | undefined>;
  hidden?: Record<string, string>;
  children?: ReactNode;
  button: ReactNode;
  tone?: "primary" | "secondary" | "danger" | "link";
  ask?: string;
  keep?: boolean;
  onDone?: (r: { id?: string; no?: string }) => void;
  className?: string;
  extra?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className={className ?? "space-y-3"}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (busy || (ask && !window.confirm(ask))) return;
        const fd = new FormData(form);
        for (const [k, v] of Object.entries(hidden)) fd.set(k, v);
        setBusy(true);
        setError("");
        try {
          const r = await run(fd);
          if (r && "error" in r) setError(r.error);
          else if (r) {
            if (!keep) form.reset();
            onDone?.(r);
          }
        } catch {
          setError(NOT_SAVED);
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={busy} className={tone === "link" ? "text-[13px] font-semibold text-teal-700 underline disabled:opacity-50" : cx(btn, tone === "primary" ? primary : tone === "danger" ? "border border-red-200 bg-white text-red-800 hover:bg-red-50" : secondary)}>{busy ? "Saving…" : button}</button>
        {extra}
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-800">{error}</p>}
    </form>
  );
}

export function CallLink({ mobile, children, className }: { mobile?: string; children: ReactNode; className?: string }) {
  if (!mobile) return null;
  return <a href={`tel:+91${mobile}`} className={className ?? "inline-flex items-center gap-1 text-[13px] font-semibold text-teal-700 underline"}><Phone className="size-3.5" />{children}</a>;
}

/** "Tomorrow", "In 3 days", "2 days late". */
export function DayPill({ day, today, done }: { day: string; today: string; done?: boolean }) {
  const n = daysTo(day, today);
  const text = done ? fmtDay(day) : n === 0 ? "Today" : n === 1 ? "Tomorrow" : n > 1 ? `In ${n} days` : `${-n} day${n === -1 ? "" : "s"} late`;
  return <Pill tone={done ? "grey" : n < 0 ? "red" : n <= 3 ? "gold" : "teal"}>{text}</Pill>;
}

export function Pill({ tone, children }: { tone: "red" | "gold" | "teal" | "grey"; children: ReactNode }) {
  const c = { red: "bg-red-50 text-red-800", gold: "bg-gold-100 text-ink", teal: "bg-teal-100 text-teal-900", grey: "bg-gray-100 text-gray-700" }[tone];
  return <span className={cx("inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-medium", c)}>{children}</span>;
}

const span = (ms: number) => {
  const min = Math.max(1, Math.round(Math.abs(ms) / 60e3));
  return min < 60 ? `${min} min` : min < 48 * 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.round(min / 1440)} days`;
};

/** The first steps of an emergency, each with the time left. `act` adds the buttons that mark a step. */
export function ClockRow({ list, now, from, act }: { list: Clock[]; now: number; from: string; act?: (k: Clock) => ReactNode }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-3">
      {list.map((k) => {
        const left = k.due ? Date.parse(k.due) - now : null;
        const late = !k.done && left !== null && left < 0;
        const start = k.key === "court" && k.due ? Date.parse(k.due) - 24 * 3600e3 : Date.parse(from);
        return (
          <li key={k.key} className={cx("border-t-4 pt-2", k.done ? "border-green-600" : late ? "border-red-600" : "border-gold-500")}>
            <p className="text-sm font-semibold text-ink">{k.label}</p>
            <p className={cx("text-[13px]", late ? "font-semibold text-red-800" : "text-muted")}>
              {k.done ? `Done${k.key === "court" && !k.due ? "" : ` in ${span(Date.parse(k.done) - start)}`}` : left === null ? "Write the time of the arrest" : late ? `Late by ${span(left)}` : `${span(left)} left`}
            </p>
            <p className="text-[12px] text-muted">Target: {k.target}</p>
            {!k.done && act?.(k)}
          </li>
        );
      })}
    </ol>
  );
}

/** The people a case or a candidate can be given to, nearest first. */
export const StaffOptions = ({ staff }: { staff: { id: string; name: string; area: string; near: boolean; covers: boolean; checked: boolean }[] }) => (
  <>
    {([["Near this place", true], ["Others", false]] as const).map(([label, near]) => {
      const list = staff.filter((a) => a.near === near);
      return list.length > 0 && <optgroup key={label} label={label}>{list.map((a) => <option key={a.id} value={a.id}>{a.name}{a.area && ` (${a.area === "AP" || a.area === "TG" ? states[a.area].en : a.area})`}{a.covers && ", covers this police station"}{!a.checked && ", not checked yet"}</option>)}</optgroup>;
    })}
  </>
);
