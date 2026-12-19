import { smsOn } from "../otp";
import { getDict } from "@/lib/dict";
import { isLocale, type Locale } from "@/lib/locales";
import { allPosts, getSettings, publishedEvents } from "../content";
import { publicStats } from "../stats";
import { notFound } from "../http";
import { openRoleSlugs } from "../forms";

/* Data for the public website. Only public fields leave the server. */

function lang(q: URLSearchParams): Locale {
  const l = q.get("lang") || "";
  if (!isLocale(l)) notFound();
  return l;
}

export const siteViews = {
  /** Whether forms ask for an SMS code (only once real SMS is set up). */
  "site.formMode": async () => ({ sms: smsOn() }),
  /** Notice bar text edited in the control room. */
  "site.layout": async () => {
    const s = await getSettings();
    return {
      noticeTe: s.noticeTe || "",
      noticeEn: s.noticeEn || "",
      // Which sign-up forms beyond Member and Volunteer are open (switched in the control room).
      foundingOpen: !!s.foundingFormOpen,
      openRoles: openRoleSlugs(s.openRoles),
    };
  },

  "site.home": async (q: URLSearchParams) => {
    const l = lang(q);
    const [stats, posts, settings] = await Promise.all([publicStats(), allPosts(l, getDict(l).posts), getSettings()]);
    return {
      stats,
      posts: posts.slice(0, 2),
      founderQuote: (l === "te" ? settings.founderQuoteTe : settings.founderQuoteEn) || "",
    };
  },

  "site.news": async (q: URLSearchParams) => {
    const l = lang(q);
    return { posts: await allPosts(l, getDict(l).posts) };
  },

  "site.post": async (q: URLSearchParams) => {
    const l = lang(q);
    const p = (await allPosts(l, getDict(l).posts)).find((x) => x.slug === q.get("slug"));
    if (!p) notFound();
    return { post: p };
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
