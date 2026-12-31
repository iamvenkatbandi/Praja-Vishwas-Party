import { smsOn } from "../otp";
import { joinOrder } from "@/lib/join-boxes";
import { photosOn } from "../photos";
import { coursesOn, listCourses } from "../courses";
import { isLocale, type Locale } from "@/lib/locales";
import { allPosts, getSettings, joinOptional, publishedEvents } from "../content";
import { publicStats } from "../stats";
import { notFound } from "../http";
import { currentAdmin } from "../auth";
import { read } from "../db";
import { memberByCode } from "../referrals";

/* Data for the public website. Only public fields leave the server. */

function lang(q: URLSearchParams): Locale {
  const l = q.get("lang") || "";
  if (!isLocale(l)) notFound();
  return l;
}

/** "Ravi Kumar" → "R••• K•••": enough to match a card, not enough to list members. */
export const maskName = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => `${w[0]}•••`).join(" ");

export const siteViews = {
  /** Membership check behind the QR code on the card. Says only whether the number is real and verified. */
  "site.verify": async (q: URLSearchParams) => {
    const no = (q.get("no") || "").trim().toUpperCase().slice(0, 30);
    if (!no) return { result: null };
    const m = await read((db) => db.members.find((x) => x.memberNo === no));
    if (!m || m.status === "rejected") return { result: { memberNo: no, found: false as const } };
    return {
      result: {
        memberNo: m.memberNo,
        found: true as const,
        verified: m.status === "verified",
        name: maskName(m.name),
        kind: m.kind.includes("founder") ? "founder" : m.kind.includes("member") ? "member" : "volunteer",
        since: m.createdAt.slice(0, 7),
      },
    };
  },

  /** Whether a referral link belongs to a member. Says nothing about who. */
  "site.referral": async (q: URLSearchParams) => {
    const code = (q.get("code") || "").slice(0, 12);
    return { valid: await read((db) => !!memberByCode(db.members, code)) };
  },

  /** Whether forms ask for an SMS code (only once real SMS is set up), whether photos can be kept, which Join boxes may be left empty, and their order. */
  "site.formMode": async () => {
    const s = await getSettings();
    return { sms: smsOn(), photos: await photosOn(), optional: joinOptional(s), order: joinOrder(s.joinOrder) };
  },
  /** Notice bar text edited in the control room. */
  "site.layout": async () => {
    const s = await getSettings();
    return {
      noticeTe: s.noticeTe || "",
      noticeEn: s.noticeEn || "",
      // The footer names the Courses page once there is a course to see.
      courses: (await coursesOn()) && (await listCourses().catch(() => [])).some((c) => c.status === "open" || c.status === "soon"),
    };
  },

  "site.home": async (q: URLSearchParams) => {
    const l = lang(q);
    const [stats, posts, settings] = await Promise.all([publicStats(), allPosts(l), getSettings()]);
    return {
      stats,
      posts: posts.slice(0, 2),
      founderQuote: (l === "te" ? settings.founderQuoteTe : settings.founderQuoteEn) || "",
    };
  },

  "site.news": async (q: URLSearchParams) => {
    const l = lang(q);
    return { posts: await allPosts(l) };
  },

  "site.post": async (q: URLSearchParams) => {
    const l = lang(q);
    const p = (await allPosts(l)).find((x) => x.slug === q.get("slug"));
    if (!p) notFound();
    return { post: p };
  },

  /** A form built in the control room, by its link. Drafts show only to signed-in staff (preview). */
  "site.appForm": async (q: URLSearchParams) => {
    const slug = q.get("slug") || "";
    const f = await read((db) => db.appForms.find((x) => x.slug === slug)).catch(() => undefined);
    if (!f) notFound();
    const staff = await currentAdmin();
    if (f.status === "draft" && !staff) notFound();
    const lh = await read((db) => db.settings?.letterhead || {}).catch(() => ({}) as Record<string, string | undefined>);
    return {
      // Staff may type in paper forms, also after the form is turned off.
      staff: !!staff,
      // Contact lines printed at the foot of the paper form.
      letterhead: { phone: lh.phone, email: lh.email, address: lh.address },
      slug: f.slug,
      title: f.title,
      description: f.description || "",
      status: f.status,
      fields: f.status === "closed" && !staff ? [] : f.fields,
    };
  },

  /** Contact lines printed at the foot of the paper skills form. */
  "site.skillsPaper": async () => {
    const { phone, email, address } = (await getSettings()).letterhead || {};
    return { phone, email, address };
  },

  "site.events": async () => {
    const events = (await publishedEvents()).map((e) => ({
      id: e.id, title: e.title, body: e.body, startsAt: e.startsAt, venue: e.venue,
      state: e.state, district: e.district, volunteersNeeded: e.volunteersNeeded, status: e.status,
    }));
    const cutoff = Date.now() - 6 * 3600e3;
    return {
      upcoming: events.filter((e) => new Date(e.startsAt).getTime() >= cutoff),
      past: events.filter((e) => new Date(e.startsAt).getTime() < cutoff).reverse().slice(0, 12),
    };
  },
};
