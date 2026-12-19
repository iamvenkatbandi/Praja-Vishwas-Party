import Link from "@/components/Link";
import type { ReactNode } from "react";

export function Kicker({ children, light }: { children: ReactNode; light?: boolean }) {
  return (
    <p className={`inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.16em] ${light ? "text-gold-400" : "text-teal-700"}`}>
      <span aria-hidden className={`h-px w-8 ${light ? "bg-gold-400" : "bg-gold-500"}`} />
      {children}
    </p>
  );
}

export function PageHero({ kicker, title, lead, children }: { kicker: string; title: string; lead?: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-teal-900 text-white">
      <div aria-hidden className="absolute inset-0 rays opacity-80" />
      <div aria-hidden className="absolute inset-0 grain" />
      <div className="relative mx-auto max-w-7xl px-5 pt-20 pb-20 md:pt-28 md:pb-24">
        <div className="max-w-3xl rise">
          <Kicker light>{kicker}</Kicker>
          <h1 className="font-display mt-5 text-4xl md:text-6xl font-semibold leading-[1.08] tracking-tight text-balance">{title}</h1>
          {lead && <p className="mt-6 text-lg md:text-xl text-teal-100/90 leading-relaxed max-w-2xl">{lead}</p>}
          {children}
        </div>
      </div>
      <div className="h-1.5 bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600" />
    </section>
  );
}

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-7xl px-5 ${className}`}>{children}</div>;
}

export function ButtonLink({ href, children, variant = "gold", className = "" }: { href: string; children: ReactNode; variant?: "gold" | "light" | "outline" | "teal"; className?: string }) {
  const styles = {
    gold: "bg-gold-500 text-teal-950 hover:bg-gold-400 shadow-[0_10px_30px_-10px_rgba(232,168,36,0.8)]",
    light: "bg-white text-teal-800 hover:bg-teal-50",
    outline: "ring-1 ring-current text-teal-700 hover:bg-teal-50",
    teal: "bg-teal-700 text-white hover:bg-teal-800",
  }[variant];
  return (
    <Link href={href} className={`inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 text-[16px] font-semibold transition ${styles} ${className}`}>
      {children}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}

const paths: Record<string, ReactNode> = {
  jobs: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" /></>,
  water: <path d="M12 2.7C9 7 6 10.5 6 14a6 6 0 0 0 12 0c0-3.5-3-7-6-11.3z" />,
  shield: <><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  hands: <><path d="M7 11V5a2 2 0 0 1 4 0v6" /><path d="M11 10V4a2 2 0 0 1 4 0v7" /><path d="M15 10.5V7a2 2 0 0 1 4 0v6a8 8 0 0 1-8 8h-1a7 7 0 0 1-6-3.5L2.5 15a2 2 0 0 1 3.4-2L7 15" /></>,
  crown: <><path d="M3 18h18M4 8l4 4 4-7 4 7 4-4-2 10H6z" /></>,
  check: <path d="M5 12l5 5 9-10" />,
  doc: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></>,
  pen: <><path d="M4 20h4L20 8l-4-4L4 16z" /><path d="M14 6l4 4" /></>,
  send: <><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4z" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  phone: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></>,
  pin: <><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></>,
  download: <><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></>,
};

export function Icon({ name, className = "size-6" }: { name: keyof typeof paths | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {paths[name] ?? paths.star}
    </svg>
  );
}

/** Shown in place of a sign-up form the team has switched off: points people to Member and Volunteer. */
export function ClosedPanel({ title, text, lang, join, volunteer }: { title: string; text: string; lang: string; join: string; volunteer: string }) {
  return (
    <div className="rounded-[32px] bg-white ring-1 ring-line p-8 md:p-10 shadow-xl shadow-teal-900/5">
      <span className="grid place-items-center size-12 rounded-2xl bg-teal-50 text-teal-700"><Icon name="hands" /></span>
      <h2 className="font-display mt-6 text-2xl md:text-3xl font-semibold">{title}</h2>
      <p className="mt-3 text-lg text-muted leading-relaxed">{text}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href={`/${lang}/join`}>{join}</ButtonLink>
        <ButtonLink href={`/${lang}/volunteer`} variant="outline">{volunteer}</ButtonLink>
      </div>
    </div>
  );
}
