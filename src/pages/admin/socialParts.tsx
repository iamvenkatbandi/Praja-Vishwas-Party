import { useState, type ReactNode } from "react";
import { Image as ImageIcon } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { usePathname } from "@/lib/nav";
import { can } from "@/lib/roles";
import { approves, desks, platformKeys, postStatus, type Desk } from "@/lib/social";
import { platformNames, type Platform } from "@/lib/social-map";
import { states } from "@/lib/places";
import type { ViewData } from "@server/views";
import { hourAndDay, holdStarts, votingEnds } from "@/lib/social-local";
import { toBlob } from "./docs/canvas";
import { PlatformMark } from "./SocialMap";
import { Badge, Card, PageHead, btn, cx, secondary } from "./ui";

/* Pieces shared by the Social Media Wing pages. */

export const SOCIAL = "/admin/social-media-wing";
export type DeskData = ViewData<"admin.socialdesk">;
export type PostRow = DeskData["posts"][number];
export type PlaceRow = DeskData["places"][number];

/** The wing's tabs. Each person sees only the ones their role may open. */
export function SocialTabs() {
  const { me: u } = useView("admin.panel");
  const path = usePathname();
  const work = can.social(u);
  const tabs = [
    { href: SOCIAL, label: "Today", show: work },
    { href: `${SOCIAL}/calendar`, label: "Calendar", show: work && u.role !== "social_place" },
    { href: `${SOCIAL}/posts`, label: "Posts", show: work },
    { href: `${SOCIAL}/news`, label: "Local news", show: work },
    { href: `${SOCIAL}/replies`, label: "Replies", show: work },
    { href: `${SOCIAL}/accounts`, label: u.role === "social_place" ? "My accounts" : "Accounts", show: work },
    { href: `${SOCIAL}/locals`, label: "Mandals and villages", show: work },
    { href: `${SOCIAL}/election`, label: "Election time", show: work },
    { href: `${SOCIAL}/report`, label: "Weekly report", show: work && approves(u).length > 0 },
    { href: `${SOCIAL}/map`, label: "Team map", show: can.seeOrg(u) },
  ].filter((t) => t.show);
  if (tabs.length < 2) return null;
  return (<>
    <nav aria-label="Social Media Wing" className="mb-6 flex gap-1 overflow-x-auto border-b border-line print:hidden">
      {tabs.map((t) => {
        const on = t.href === SOCIAL ? path === SOCIAL : path.startsWith(t.href);
        return <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm", on ? "border-teal-700 font-semibold text-teal-900" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>;
      })}
    </nav>
    {work && path !== `${SOCIAL}/election` && <ElectionNotice />}
  </>);
}

/** On every tab while election time is on: when posting stops, and when it starts again. */
function ElectionNotice() {
  const { list } = useView("admin.socialelection");
  const now = list.filter((e) => e.stage !== "over");
  if (!now.length) return null;
  return (
    <div className="mb-6 space-y-2">
      {now.map((e) => (
        <Link key={e.id} href={`${SOCIAL}/election`} className={cx("block rounded-md border px-4 py-3 text-sm", e.stage === "hold" ? "border-red-300 bg-red-50 text-red-900" : "border-gold-400 bg-gold-50 text-ink")}>
          {e.stage === "hold" ? <><b>Stop posting for {e.name}.</b> Nothing goes out there until voting ends, {hourAndDay(votingEnds(e))}.</> : <><b>Election time: {e.name}.</b> Posting stops there on {hourAndDay(holdStarts(e))}.</>} <span className="font-semibold underline">See the rules</span>
        </Link>
      ))}
    </div>
  );
}

export const StepNotOn = ({ file }: { file: string }) => (
  <Card title="Not switched on yet"><p className="text-sm text-ink">This part needs one more database step. Run <code>supabase/migrations/{file}</code> once in the Supabase SQL editor, then open this page again.</p></Card>
);
export const MoreNotOn = () => <StepNotOn file="010_pvp_social_more.sql" />;

export function NotOn() {
  return <Card title="Not switched on yet"><p className="text-sm text-ink">Posts and accounts need their own tables. Run <code>supabase/migrations/009_pvp_social.sql</code> once in the Supabase SQL editor, then open this page again. The team map works already.</p></Card>;
}

export const Marks = ({ list, className = "size-5" }: { list: Platform[]; className?: string }) => (
  <span className="flex gap-1.5">{list.map((p) => <span key={p} title={platformNames[p]}><PlatformMark p={p} className={className} /><span className="sr-only">{platformNames[p]}</span></span>)}</span>
);

export const pictureUrl = (post: string, picture: string) => `/api/admin/social-pictures/${post}/${picture}`;
export function Thumb({ post, picture, className = "h-16 w-[52px]" }: { post: string; picture?: string; className?: string }) {
  if (!picture) return <span aria-hidden className={cx("flex shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted", className)}><ImageIcon className="size-4" /></span>;
  return <img src={pictureUrl(post, picture)} alt="" loading="lazy" className={cx("shrink-0 rounded-md border border-line object-cover", className)} />;
}

export const StatusBadge = ({ p }: { p: Pick<PostRow, "status"> }) => <Badge value={postStatus[p.status].badge} label={postStatus[p.status].label} />;
export const deskNames: Record<Desk, string> = { main: "Main party", AP: states.AP.en, TG: states.TG.en };

/** The pages of the second step share this head. */
export function MoreHead({ title, sub, actions }: { title: string; sub: string; actions?: ReactNode }) {
  return (
    <>
      <AdminTitle title={`${title} | Social Media Wing`} />
      <PageHead title={title} sub={sub} actions={actions} />
      <SocialTabs />
    </>
  );
}

export const clock12 = (t?: string) => {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};
/** "Guntur · Andhra Pradesh", or the name of a team. */
export const placeName = (x: { id?: string; state?: string; constituency?: string }) => x.constituency ?? (x.state ? `${states[x.state as "AP" | "TG"].en} team` : "Main party");
export const nameOfKey = (key: string, places: PlaceRow[]) => {
  const x = places.find((y) => y.id === key);
  return x ? placeName(x) : key === "main" ? "Main party" : `${deskNames[key as Desk] ?? key} team`;
};

/* Pictures */

/** Makes a picture small enough to send: at most 4 MB, and 2160 points on its longer side. */
async function shrink(file: File): Promise<Blob> {
  if (/^image\/(jpeg|png)$/.test(file.type) && file.size <= 4 * 1024 * 1024) return file;
  const image = await createImageBitmap(file);
  const k = Math.min(1, 2160 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * k);
  canvas.height = Math.round(image.height * k);
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(image, 0, 0, canvas.width, canvas.height);
  return toBlob(canvas, "image/jpeg", 0.88);
}

/** Sends pictures one by one to a post or to local news. Answers with what went wrong, or with nothing. */
export async function sendPictures(id: string, files: File[], say: (text: string) => void): Promise<string> {
  try {
    for (const [i, f] of files.entries()) {
      say(`Adding ${i + 1} of ${files.length}…`);
      const body = await shrink(f).catch(() => null);
      if (!body) return `${f.name} is not a picture this browser can open. Use JPG or PNG.`;
      const res = await fetch(`/api/admin/social-pictures/${id}`, { method: "POST", body, headers: { "Content-Type": body.type }, credentials: "same-origin" });
      if (!res.ok) return ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "The picture could not be added. Try again.";
    }
    return "";
  } catch {
    return "The picture could not be added. Check the internet connection and try again.";
  }
}

/** Boxes to tick for the apps a post goes to. */
export function PlatformPicks({ value, onChange }: { value: Platform[]; onChange: (v: Platform[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Accounts">
      {platformKeys.map((p) => (
        <label key={p} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium", value.includes(p) ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
          <input type="checkbox" name="platforms" value={p} checked={value.includes(p)} onChange={(e) => onChange(platformKeys.filter((k) => (k === p ? e.target.checked : value.includes(k))))} className="size-4 accent-teal-700" />
          <PlatformMark p={p} className="size-5" />{platformNames[p]}
        </label>
      ))}
    </div>
  );
}

/** The team a post is from. One team only: no choice is shown. */
export function DeskPick({ list, name = "from", value, onChange }: { list: Desk[]; name?: string; value: Desk; onChange: (d: Desk) => void }) {
  if (list.length < 2) return <input type="hidden" name={name} value={value} />;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Which team">
      {desks.filter((d) => list.includes(d)).map((d) => (
        <label key={d} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", d === value ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
          <input type="radio" name={name} value={d} checked={d === value} onChange={() => onChange(d)} className="accent-teal-700" />{deskNames[d]}
        </label>
      ))}
    </div>
  );
}

export function CopyButton({ text, label = "Copy", disabled }: { text: string; label?: string; disabled?: boolean }) {
  const [state, setState] = useState<"" | "ok" | "no">("");
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={async () => {
        const ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
        setState(ok ? "ok" : "no");
        setTimeout(() => setState(""), 2500);
      }}
      className={cx(btn, secondary)}
    >
      <span aria-live="polite">{state === "ok" ? "Copied" : state === "no" ? "Select the words and copy them" : label}</span>
    </button>
  );
}

export const today = () => dayIST();
