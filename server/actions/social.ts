import { audit, now, tx, type AdminUser } from "../db";
import { addRecord, deletePicture, deleteRecord, getRecord, listElections, listRecords, localsOn, moreOn, updateRecord, updateShare } from "../social";
import { platformNames, type Platform } from "@/lib/social-map";
import { isValidDistrict } from "@/lib/places";
import { dayIST, mondayOf } from "@/lib/legal";
import { electionsOf } from "@/lib/social-local";
import { MIN_LINE, NO, changeNumbers, holdError, isDay, log, me, newPost, nextNo, readCount, s, sameLine, type SocialResult } from "./social-shared";
import {
  approves, cleanLink, desksOf, isConstituency, isDraft, keepsAccounts, missing, placeKey, platformKeys, postsFor, reaches, readPlan, seesPost, tidyName,
  type Desk, type SocialAccount, type SocialPlace, type SocialPost, type StateKey,
} from "@/lib/social";

/*
 * The Social Media Wing's daily work. Every change checks the person's role and area again on the server.
 * Nothing here posts anything: people post in each app and paste the link.
 */

export type { SocialResult };

const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const chosen = (fd: FormData) => platformKeys.filter((k) => fd.getAll("platforms").includes(k));
const LOCKED = "This post is approved or waiting for approval, so it cannot be changed now.";

const line = (p: SocialPost, u: AdminUser, text: string) => {
  p.log.unshift({ at: now(), by: u.name, text });
  p.log.length = Math.min(p.log.length, 60);
  p.updatedAt = now();
};
/** Adds a post, or changes one that is still being made. */
export async function saveSocialPost(fd: FormData): Promise<SocialResult> {
  const u = await me();
  if (!u) return { error: NO };
  const title = s(fd, "title", 140);
  const day = s(fd, "day", 10);
  const time = s(fd, "time", 5);
  if (title.length < 3) return { error: "Write in a few words what the post is about." };
  if (!isDay(day)) return { error: "Choose the day." };
  if (time && !isTime(time)) return { error: "Check the time." };
  const video = s(fd, "video", 500);
  if (video && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(video)) return { error: "The video link must start with https://" };
  const platforms = chosen(fd);
  const id = s(fd, "id", 40);
  if (!id) {
    const from = s(fd, "from", 5) as Desk;
    if (!desksOf(u).includes(from)) return { error: "Choose which team makes this post." };
    const p = newPost(u, await nextNo(), from, { title, day, time: time || undefined, platforms });
    await addRecord("post", p);
    await log(u, "plan", p.postNo);
    return { ok: true, id: p.id };
  }
  const words: SocialPost["words"] = {};
  for (const k of platformKeys) {
    const w = s(fd, `words-${k}`, 5000);
    if (w) words[k] = w;
  }
  const photos = s(fd, "photos", 10);
  const ai = s(fd, "ai", 10);
  const ad = s(fd, "ad", 10);
  const r = await updateRecord("post", id, (p) => {
    if (!desksOf(u).includes(p.from)) return NO;
    if (!isDraft(p)) return LOCKED;
    if ((p.savedAt ?? "") !== s(fd, "base", 40)) return "Someone else saved this post while you were writing. Copy your words, then open the page again.";
    Object.assign(p, {
      title, day, time: time || undefined, platforms, words, video: video || undefined, tip: s(fd, "tip", 500) || undefined,
      toStates: p.from === "main" ? (["AP", "TG"] as StateKey[]).filter((x) => fd.getAll("toStates").includes(x)) : [],
      toPlaces: fd.get("toPlaces") === "on",
      toLocals: fd.get("toPlaces") === "on" && fd.get("toLocals") === "on",
      factsOk: fd.get("factsOk") === "on" || undefined,
      photos: photos === "none" || photos === "allowed" ? photos : undefined,
      ai: ai === "no" || ai === "labelled" ? ai : undefined,
      ad: ad === "no" || ad === "certified" ? ad : undefined,
      adNo: ad === "certified" ? s(fd, "adNo", 80) || undefined : undefined,
    } satisfies Partial<SocialPost>);
    if (p.status === "idea" && Object.keys(words).length) p.status = "making";
    p.updatedAt = p.savedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "write", r.record.postNo);
  return { ok: true, id, savedAt: r.record.savedAt };
}

/** Plans many posts at once, from rows copied out of a sheet: a day and a title on each line. */
export async function addSocialPlan(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const from = s(fd, "from", 5) as Desk;
  if (!u || !desksOf(u).includes(from)) return { error: NO };
  const { rows, bad } = readPlan(s(fd, "rows", 40_000));
  if (bad.length) return { error: `Nothing was added. These lines have no day or no title: ${bad.slice(0, 3).map((b) => `“${b}”`).join(", ")}${bad.length > 3 ? ` and ${bad.length - 3} more` : ""}` };
  if (!rows.length) return { error: "Paste at least one line." };
  if (rows.length > 120) return { error: "Add at most 120 posts at a time." };
  const time = s(fd, "time", 5);
  const first = await tx((db) => {
    const n = db.counters.social ?? 0;
    db.counters.social = n + rows.length;
    audit(db, { actor: u.email, action: "social.plan", target: `${rows.length} posts` });
    return n;
  });
  const platforms = chosen(fd);
  for (const [i, row] of rows.entries()) await addRecord("post", newPost(u, `SM-${String(first + i + 1).padStart(5, "0")}`, from, { ...row, time: isTime(time) ? time : undefined, platforms }));
  return { ok: true, note: `${rows.length} post${rows.length === 1 ? "" : "s"} added to the calendar.` };
}

type Step = "send" | "approve" | "back" | "stop" | "result" | "move";
/** Moves a post on: to approval, to the places, back to the makers, or stopped. */
export async function stepSocialPost(fd: FormData): Promise<SocialResult> {
  const u = await me();
  if (!u) return { error: NO };
  const step = s(fd, "step", 10) as Step;
  const text = s(fd, "text", 600);
  const elections = await listElections();
  const r = await updateRecord("post", s(fd, "id", 40), (p) => {
    const mine = desksOf(u).includes(p.from);
    const head = approves(u).includes(p.from);
    if (step === "send" || step === "approve") {
      if (step === "send" ? !mine : !head) return NO;
      if (!isDraft(p) && !(step === "approve" && p.status === "review")) return "Someone already moved this post on. Look at it again.";
      const gaps = missing(p, electionsOf(elections, p).length > 0);
      if (gaps.length) return gaps.join(" ");
      delete p.backReason;
      if (step === "send") {
        p.status = "review";
        return line(p, u, "Sent for approval.");
      }
      p.status = "approved";
      p.approvedAt = now();
      p.approvedBy = u.name;
      return line(p, u, "Approved.");
    }
    if (step === "back") {
      if (!(head || mine) || p.status !== "review") return NO;
      if (head && !text) return "Write what must change.";
      p.status = "making";
      p.backReason = text || undefined;
      return line(p, u, text ? `Sent back: ${text}` : "Taken back to change it.");
    }
    if (step === "stop") {
      if (!head || p.status !== "approved") return NO;
      if (!text) return "Write why it is stopped. The places will read it.";
      p.status = "stopped";
      p.stopReason = text;
      return line(p, u, `Stopped: ${text}`);
    }
    if (step === "move") {
      const day = s(fd, "day", 10);
      const time = s(fd, "time", 5);
      if (!head || p.status !== "approved") return NO;
      if (!isDay(day) || (time && !isTime(time))) return "Check the day and the time.";
      p.day = day;
      p.time = time || undefined;
      return line(p, u, `Moved to ${day}${time ? `, ${time}` : ""}.`);
    }
    if (step === "result") {
      if (!mine || !p.approvedAt) return NO;
      const views = readCount(s(fd, "views", 15));
      if (views === null) return "Write the views as a number.";
      p.result = text || undefined;
      p.views = views;
      return line(p, u, "Result written.");
    }
    return NO;
  });
  if ("error" in r) return r;
  await log(u, step, r.record.postNo);
  return { ok: true };
}

/** Deletes a post that was never approved. */
export async function deleteSocialPost(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const p = u && (await getRecord("post", s(fd, "id", 40)));
  if (!u || !p || !desksOf(u).includes(p.from)) return { error: NO };
  if (!isDraft(p)) return { error: LOCKED };
  await deleteRecord("post", p.id);
  // The news it was made from is free to be used again.
  if (p.newsId) await updateRecord("news", p.newsId, (x) => { x.status = "new"; delete x.postId; delete x.postNo; });
  await log(u, "delete", p.postNo);
  return { ok: true };
}

export async function removeSocialPicture(fd: FormData): Promise<SocialResult> {
  const u = await me();
  if (!u) return { error: NO };
  const picture = s(fd, "picture", 40);
  const r = await updateRecord("post", s(fd, "id", 40), (p) => {
    if (!desksOf(u).includes(p.from)) return NO;
    if (!isDraft(p)) return LOCKED;
    if (!p.pictures.some((x) => x.id === picture)) return "This picture is already gone.";
    p.pictures = p.pictures.filter((x) => x.id !== picture);
    p.updatedAt = now();
  });
  if ("error" in r) return r;
  await deletePicture(picture);
  return { ok: true };
}

/* ---------- what each place does ---------- */

/** Keeps the time of the last post of an account, so that quiet accounts show up. */
async function touch(place: string, platform: Platform, url: string) {
  if (place === "main") return;
  await updateRecord("place", place, (x) => {
    const a = x.accounts[platform];
    if (!a) return "none";
    a.lastAt = now();
    a.lastUrl = url;
  });
}

/** Saves a place's own line, the link of its post on one app, or that a stopped post was taken down. */
export async function saveSocialShare(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const place = s(fd, "place", 200);
  const post = u && (await getRecord("post", s(fd, "id", 40)));
  if (!u || !post || !seesPost(u, post) || !reaches(post, place) || !postsFor(u, place)) return { error: NO };
  const what = s(fd, "what", 10);
  const own = place !== post.from;
  if (what === "down") {
    if (post.status !== "stopped") return { error: "This post is not stopped." };
    const r = await updateShare(post.id, place, (x) => void (x.downAt = now()));
    if ("error" in r) return r;
    await log(u, "down", post.postNo);
    return { ok: true };
  }
  if (post.status !== "approved") return { error: post.status === "stopped" ? "This post is stopped. Do not post it." : "This post is not approved yet." };
  const held = await holdError(place);
  if (held) return { error: held };
  if (what === "line") {
    const text = s(fd, "line", 300);
    if (text.length < MIN_LINE) return { error: "Write a few words about your own place." };
    const r = await updateShare(post.id, place, (x, others) => {
      if (others.some((o) => sameLine(o) === sameLine(text))) return "Another place already wrote this same line. Change yours, so that the posts are not the same.";
      x.line = text;
    });
    return "error" in r ? r : { ok: true };
  }
  const platform = s(fd, "platform", 12) as Platform;
  if (what !== "link" || !post.platforms.includes(platform)) return { error: NO };
  const typed = s(fd, "url", 500);
  const url = cleanLink(platform, typed);
  if (typed && !url) return { error: `This is not a link to a post on ${platformNames[platform]}.` };
  const r = await updateShare(post.id, place, (x) => {
    if (own && !x.line) return "Write your own line first.";
    if (url) x.links[platform] = { url, at: now(), by: u.name };
    else delete x.links[platform];
  });
  if ("error" in r) return r;
  if (url) {
    await touch(place, platform, url);
    await log(u, "posted", `${post.postNo} ${place}`);
  }
  return { ok: true };
}

/** A place posted something of its own: only the link is kept, so that the account does not count as quiet. */
export async function noteOwnPost(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const place = s(fd, "place", 200);
  if (!u || !postsFor(u, place) || place === "main") return { error: NO };
  const held = await holdError(place);
  if (held) return { error: held };
  const typed = s(fd, "url", 500);
  const platform = platformKeys.find((k) => cleanLink(k, typed));
  if (!platform) return { error: "Paste the link of a post on YouTube, Instagram, Facebook or X." };
  const x = await getRecord("place", place);
  if (!x?.accounts[platform]) return { error: `Add your ${platformNames[platform]} account first.` };
  await touch(place, platform, cleanLink(platform, typed)!);
  if (await moreOn()) await changeNumbers(place, mondayOf(dayIST()), (n) => void (n.own = (n.own ?? 0) + 1));
  await log(u, "own_post", place);
  return { ok: true };
}

/* ---------- accounts ---------- */

/** Adds a place with its accounts, or changes them. Never a password: only the name, the link and who runs it. */
export async function saveSocialPlace(fd: FormData): Promise<SocialResult> {
  const u = await me();
  if (!u) return { error: NO };
  const state = s(fd, "state", 5) as StateKey;
  const district = s(fd, "district", 80);
  const constituency = tidyName(s(fd, "constituency", 80));
  if (state !== "AP" && state !== "TG") return { error: "Choose the state." };
  if (constituency && !isValidDistrict(state, district)) return { error: "Choose the district." };
  if (district && !constituency) return { error: "Write the constituency." };
  const id = placeKey(state, district, constituency);
  if (!keepsAccounts(u, id)) return { error: "This place is outside your area." };
  const typed: Partial<Record<Platform, Omit<SocialAccount, "addedAt">>> = {};
  for (const k of platformKeys) {
    const handle = s(fd, `handle-${k}`, 80);
    const link = s(fd, `url-${k}`, 500);
    if (!handle && !link) continue;
    const url = link ? cleanLink(k, link) : undefined;
    if (url === null) return { error: `The ${platformNames[k]} link does not go to ${platformNames[k]}.` };
    if (!handle) return { error: `Write the name of the ${platformNames[k]} account.` };
    typed[k] = { handle, url, runBy: s(fd, `runBy-${k}`, 80) || undefined, standIn: s(fd, `standIn-${k}`, 80) || undefined, twoStep: fd.get(`twoStep-${k}`) === "on" || undefined };
  }
  const isNew = fd.get("isNew") === "yes";
  const blank: SocialPlace = { id, state, district: constituency ? district : undefined, constituency: constituency || undefined, accounts: {}, updatedAt: now() };
  await addRecord("place", blank);
  const r = await updateRecord("place", id, (x) => {
    if (isNew && Object.keys(x.accounts).length) return "This place is already in the list. Open it there to change it.";
    const next: SocialPlace["accounts"] = {};
    for (const k of platformKeys) {
      const t = typed[k];
      const old = x.accounts[k];
      if (t) next[k] = { ...t, addedAt: old?.url || !t.url ? (old?.addedAt ?? now()) : now(), lastAt: old?.lastAt, lastUrl: old?.lastUrl };
    }
    x.accounts = next;
    x.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "accounts", id);
  return { ok: true, id };
}

export async function deleteSocialPlace(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const id = s(fd, "id", 200);
  if (!u || !["founder", "social_lead"].includes(u.role) || !isConstituency(id) || !keepsAccounts(u, id)) return { error: NO };
  if ((await localsOn()) && (await listRecords("local", "place", [id])).length) return { error: "Remove its mandals and villages first, so that their links stop working." };
  await deleteRecord("place", id);
  await log(u, "place_delete", id);
  return { ok: true };
}
