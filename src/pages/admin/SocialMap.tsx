import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, AtSign, User, Users } from "lucide-react";
import Link from "@/components/Link";
import { mainAccounts, mainLevel, placeCount, platformNames, platformTotal, socialTotals, teamSize, wingLevels, type Platform, type SocialLevel } from "@/lib/social-map";
import { Stem } from "./OrgChart";
import SocialTeams, { type WingData } from "./SocialTeams";
import { StatCard, cx } from "./ui";

const num = (n: number) => n.toLocaleString("en-IN");
const count = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

const marks: Record<Platform, { colour: string; mark: ReactNode }> = {
  youtube: { colour: "#E62117", mark: <path d="M9 7l9 5-9 5z" fill="#fff" /> },
  instagram: {
    colour: "#C13584",
    mark: (
      <g fill="none" stroke="#fff" strokeWidth="2">
        <rect x="5" y="5" width="14" height="14" rx="4" />
        <circle cx="12" cy="12" r="3.3" />
      </g>
    ),
  },
  facebook: { colour: "#1877F2", mark: <path d="M13.4 20v-7h2.5l.4-3h-2.9V8.3c0-.9.3-1.4 1.5-1.4h1.5V4.2c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8V10H8v3h2.5v7z" fill="#fff" /> },
  x: { colour: "#111", mark: <path d="M6 6l12 12M18 6L6 18" stroke="#fff" strokeWidth="2.4" /> },
};

export function PlatformMark({ p, className = "size-8" }: { p: Platform; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cx("shrink-0", className)}>
      <rect width="24" height="24" rx="6" fill={marks[p].colour} />
      {marks[p].mark}
    </svg>
  );
}

function PlatformRow({ list }: { list: Platform[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2">
      {list.map((p) => (
        <li key={p} className="flex items-center gap-1.5 text-xs font-medium text-ink">
          <PlatformMark p={p} className="size-6" /> {platformNames[p]}
        </li>
      ))}
    </ul>
  );
}

/** The main party's own four accounts, with links to the ones already open. */
function MainAccounts() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {(Object.keys(mainAccounts) as Platform[]).map((p) => {
        const a = mainAccounts[p];
        return (
          <li key={p} className="flex min-w-0 items-center gap-2.5 rounded-md border border-line p-3">
            <PlatformMark p={p} />
            <span className="min-w-0 text-xs">
              <span className="block font-semibold text-ink">{platformNames[p]}</span>
              {a ? (
                <a href={a.href} target="_blank" rel="noopener noreferrer" className="block truncate text-teal-700 hover:underline">{a.handle}</a>
              ) : (
                <span className="text-gold-600">To be opened</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** One state's side of a level: an example account, and how many there are. */
function StateSide({ level: l, code, name }: { level: SocialLevel; code: "AP" | "TG"; name: string }) {
  const places = l.places![code];
  return (
    <div className="rounded-md border border-line p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{name}</p>
      {l.example && <p className="mt-1 text-sm font-semibold text-teal-900">Praja Vishwas Party {l.example[code]}</p>}
      {l.example && places > 1 && <p className="text-xs text-muted">and {num(places - 1)} more {l.many}</p>}
      {!l.example && <p className="mt-1 text-sm font-semibold text-teal-900">{count(places, l.one, l.many)}</p>}
      <p className="mt-2 text-xs tabular-nums text-ink">
        {l.platforms.length ? count(places * l.platforms.length, "account") : "No accounts"}, {count(places * teamSize(l), "person", "people")}
      </p>
    </div>
  );
}

function LevelCard({ level: l, data }: { level: SocialLevel; data: WingData }) {
  const { accounts, people } = socialTotals([l]);
  const gold = l.runBy === "supporters";
  return (
    <section aria-label={l.name} className={cx("overflow-hidden rounded-lg border bg-white lg:flex", gold ? "border-gold-400/70" : "border-teal-600/30")}>
      <header className={cx("p-4 lg:flex lg:w-52 lg:shrink-0 lg:flex-col lg:pt-5", gold ? "bg-gold-100 text-ink" : "bg-teal-900 text-white")}>
        <h2 className={cx("font-display text-xl font-semibold", !gold && "text-gold-400")}>{l.name}</h2>
        <p className={cx("text-xs", gold ? "text-ink/70" : "text-white/70")}>{l.role}</p>
        <p className="mt-3 text-sm font-semibold tabular-nums">{accounts ? count(accounts, "account") : "No accounts"}</p>
        <p className="text-sm font-semibold tabular-nums">{count(people, "person", "people")}</p>
        <p className={cx("mt-1 text-xs", gold ? "text-ink/70" : "text-white/70")}>{gold ? "Supporters or karyakarthas" : "Party volunteers"}</p>
      </header>
      <div className="min-w-0 flex-1">
        <div className="grid gap-5 p-4 xl:grid-cols-2">
          <div className={cx("min-w-0", !l.places && "xl:col-span-2")}>
            <h3 className="mb-2 text-xs font-semibold text-muted">{l.platforms.length ? `Accounts${l.places ? ` in each ${l.one}` : ""}` : "This level runs no accounts"}</h3>
            {l.places ? (
              <>
                {l.platforms.length > 0 && <div className="mb-3"><PlatformRow list={l.platforms} /></div>}
                <div className="grid gap-3 sm:grid-cols-2">
                  <StateSide level={l} code="AP" name="Andhra Pradesh" />
                  <StateSide level={l} code="TG" name="Telangana" />
                </div>
              </>
            ) : (
              <MainAccounts />
            )}
          </div>
          <div className={cx("min-w-0", !l.places && "xl:col-span-2")}>
            <h3 className="mb-2 text-xs font-semibold text-muted">{l.places ? `${count(teamSize(l), "person", "people")} in each ${l.one}` : `${teamSize(l)} people in one team, for both states`}</h3>
            <ul className={cx("grid gap-x-5 gap-y-3", l.jobs.length > 2 && "sm:grid-cols-2", !l.places && "xl:grid-cols-5")}>
              {l.jobs.map((j) => (
                <li key={j.title} className="text-xs leading-relaxed">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <span className={cx("inline-flex h-5 min-w-5 items-center justify-center rounded px-1 text-xs tabular-nums", gold ? "bg-gold-100 text-ink" : "bg-teal-100 text-teal-800")}>{j.people}</span>
                    {j.title}
                  </span>
                  <span className="mt-0.5 block text-muted">{j.does}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <SocialTeams level={l} data={data} />
      </div>
    </section>
  );
}

/** The main party's accounts, jobs and teams. */
export const MainParty = ({ data }: { data: WingData }) => <LevelCard level={mainLevel} data={data} />;

/** The wing from top to bottom: its own teams, then the accounts, jobs and teams of each level. */
export default function SocialMap({ data }: { data: WingData }) {
  const volunteers = socialTotals(wingLevels.filter((l) => l.runBy === "volunteers"));
  const supporters = socialTotals(wingLevels.filter((l) => l.runBy === "supporters"));
  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <StatCard label="Run by party volunteers" value={count(volunteers.accounts, "account")} hint={`${num(volunteers.people)} people: states, districts and constituencies`} icon={<User className="size-4" />} tone="dark" />
        <StatCard label="Run by supporters and karyakarthas" value={count(supporters.accounts, "account")} hint={`${num(supporters.people)} people, trained by the party: mandals and villages`} icon={<Users className="size-4" />} />
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-line bg-white px-5 py-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink"><AtSign className="size-4 text-teal-700" /> {count(volunteers.accounts + supporters.accounts, "account")} in the wing</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {(Object.keys(platformNames) as Platform[]).map((p) => (
            <li key={p} className="flex items-center gap-1.5 text-xs text-muted">
              <PlatformMark p={p} className="size-5" /> {platformNames[p]} <span className="font-semibold tabular-nums text-ink">{num(platformTotal(p, wingLevels))}</span>
            </li>
          ))}
        </ul>
      </div>

      <section aria-label="Wing" className="overflow-hidden rounded-lg border border-teal-600/30 bg-white">
        <p className="px-4 py-3 text-sm text-ink">
          The main party&rsquo;s accounts are run by the <Link href="/admin/it-team" className="font-semibold text-teal-700 hover:text-teal-900">Social Media and Technology (IT) Team</Link>. It sends approved posts to this wing.
        </p>
        <SocialTeams level={{ key: "wing", name: "Wing", places: null, jobs: [] }} data={data} />
      </section>
      <Stem />

      <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1"><ArrowDown className="size-3.5 text-teal-700" /> Approved posts go down</span>
        <span className="inline-flex items-center gap-1"><ArrowUp className="size-3.5 text-gold-600" /> Local news and results come up</span>
      </p>
      {wingLevels.map((l, i) => (
        <div key={l.key}>
          {i > 0 && <Stem />}
          <LevelCard level={l} data={data} />
        </div>
      ))}
      <p className="mt-5 text-xs leading-relaxed text-muted">
        The account and people numbers are the plan, not a count of accounts already open. The {num(placeCount(wingLevels[4]))} villages are those on the party&rsquo;s maps; smaller hamlets and city wards are not counted. Place names are examples.
        Add local photos and news, but never a new promise or claim.
      </p>
    </>
  );
}
