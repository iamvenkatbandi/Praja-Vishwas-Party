import { newId, now, tx } from "../db";
import { requireAdmin } from "../auth";
import { answerStarters } from "@/content/social-answers";
import { platformNames, type Platform } from "@/lib/social-map";
import { addDays, dayIST, mondayOf } from "@/lib/legal";
import { approves, cleanLink, desksOf, isConstituency, keepsAccounts, placeInArea, platformKeys, postsFor, type Desk } from "@/lib/social";
import { answersFor, passedTo, replyKinds, type ReplyKind, type SocialAnswer, type SocialNews, type SocialReply } from "@/lib/social-more";
import { addRecord, copyPictures, deletePicture, deleteRecord, getRecord, listRecords, moreOn, takesPassed, updateRecord } from "../social";
import { NO, changeNumbers, isDay, log, me, newPost, nextNo, readCount, s, type SocialResult } from "./social-shared";

/* The Social Media Wing's local news, replies, ready answers and weekly numbers. */

const start = async () => ((await moreOn()) ? me() : null);
const number = (kind: "socialNews" | "socialReply", prefix: string) => tx((db) => `${prefix}-${String((db.counters[kind] = (db.counters[kind] ?? 0) + 1)).padStart(5, "0")}`);

/* ---------- local news ---------- */

/** A constituency sends news up, or corrects it while nobody has used it yet. */
export async function saveSocialNews(fd: FormData): Promise<SocialResult> {
  const u = await start();
  if (!u) return { error: NO };
  const title = s(fd, "title", 140);
  const text = s(fd, "text", 1500);
  const day = s(fd, "day", 10);
  const video = s(fd, "video", 500);
  const photos = s(fd, "photos", 10);
  if (title.length < 3 || text.length < 10) return { error: "Write what happened in a few words, and then in two lines." };
  if (!isDay(day) || day > dayIST() || day < addDays(dayIST(), -60)) return { error: "Choose the day it happened. It cannot be in the future." };
  if (video && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(video)) return { error: "The video link must start with https://" };
  if (photos !== "none" && photos !== "allowed") return { error: "Say whether people can be recognised, and whether they agreed." };
  const fields = { title, text, day, spot: s(fd, "spot", 120) || undefined, video: video || undefined, photos } satisfies Partial<SocialNews>;
  const id = s(fd, "id", 40);
  if (id) {
    const r = await updateRecord("news", id, (x) => {
      if (!postsFor(u, x.place)) return NO;
      if (x.status !== "new") return "The state team already looked at this news, so it cannot be changed.";
      Object.assign(x, fields, { updatedAt: now() });
    });
    return "error" in r ? r : { ok: true, id };
  }
  const place = s(fd, "place", 200);
  if (!isConstituency(place) || !postsFor(u, place) || !(await getRecord("place", place))) return { error: "Choose the constituency." };
  const x: SocialNews = { ...fields, id: newId(), newsNo: await number("socialNews", "LN"), place, pictures: [], status: "new", createdAt: now(), createdBy: u.name, updatedAt: now() };
  await addRecord("news", x);
  await log(u, "news", x.newsNo);
  return { ok: true, id: x.id };
}

export async function removeNewsPicture(fd: FormData): Promise<SocialResult> {
  const u = await start();
  if (!u) return { error: NO };
  const picture = s(fd, "picture", 40);
  const r = await updateRecord("news", s(fd, "id", 40), (x) => {
    if (!postsFor(u, x.place) || x.status !== "new" || !x.pictures.some((p) => p.id === picture)) return NO;
    x.pictures = x.pictures.filter((p) => p.id !== picture);
  });
  if ("error" in r) return r;
  await deletePicture(picture);
  return { ok: true };
}

export async function deleteSocialNews(fd: FormData): Promise<SocialResult> {
  const u = await start();
  const x = u && (await getRecord("news", s(fd, "id", 40)));
  if (!u || !x || !postsFor(u, x.place)) return { error: NO };
  if (x.status !== "new") return { error: "The state team already looked at this news, so it stays in the list." };
  await deleteRecord("news", x.id);
  await log(u, "news_delete", x.newsNo);
  return { ok: true };
}

/** Starts a post from local news, with its words and copies of its pictures. It still needs its checks and approval. */
export async function takeSocialNews(fd: FormData): Promise<SocialResult> {
  const u = await start();
  const from = s(fd, "from", 5) as Desk;
  if (!u || !desksOf(u).includes(from)) return { error: NO };
  const id = s(fd, "id", 40);
  const before = await getRecord("news", id);
  if (!before || !placeInArea(u, before.place) || (from !== "main" && from !== answersFor(before.place))) return { error: NO };
  const post = newPost(u, await nextNo(), from, { title: before.title, day: dayIST(), time: undefined, platforms: ["instagram", "x"] });
  // The news is taken first, so that two people cannot make two posts from it.
  const r = await updateRecord("news", id, (x) => {
    if (x.status !== "new") return "Someone already looked at this news.";
    x.status = "used";
    x.postId = post.id;
    x.postNo = post.postNo;
    x.updatedAt = now();
  });
  if ("error" in r) return r;
  const x = r.record;
  Object.assign(post, { status: "making", newsId: x.id, video: x.video, photos: x.photos, words: Object.fromEntries(post.platforms.map((k) => [k, x.text])) });
  post.log.unshift({ at: now(), by: u.name, text: `Made from local news ${x.newsNo}, sent by ${x.createdBy}.` });
  await addRecord("post", post);
  if (x.pictures.length) {
    const pictures = await copyPictures(x.pictures, post);
    await updateRecord("post", post.id, (p) => void (p.pictures = pictures));
  }
  await log(u, "news_used", `${x.newsNo} ${post.postNo}`);
  return { ok: true, id: post.id };
}

/** The team will not use the news, and tells the sender why. */
export async function passSocialNews(fd: FormData): Promise<SocialResult> {
  const u = await start();
  if (!u) return { error: NO };
  const answer = s(fd, "answer", 400);
  if (!answer) return { error: "Write a line to the sender. It helps them to send better news." };
  const r = await updateRecord("news", s(fd, "id", 40), (x) => {
    if (!desksOf(u).includes(answersFor(x.place))) return NO;
    if (x.status !== "new") return "Someone already looked at this news.";
    x.status = "kept";
    x.answer = answer;
    x.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, "news_kept", r.record.newsNo);
  return { ok: true };
}

/* ---------- replies ---------- */

const line = (r: SocialReply, by: string, text: string) => {
  r.log.unshift({ at: now(), by, text });
  r.updatedAt = now();
};

/** Writes down a comment that needs help. False news and fake accounts go straight to the desk that handles them. */
export async function addSocialReply(fd: FormData): Promise<SocialResult> {
  const u = await start();
  const place = s(fd, "place", 200);
  if (!u || !postsFor(u, place)) return { error: NO };
  const kind = s(fd, "kind", 10) as ReplyKind;
  const platform = s(fd, "platform", 12) as Platform;
  if (!Object.hasOwn(replyKinds, kind) || !platformKeys.includes(platform)) return { error: "Choose what it is and where it was." };
  const text = s(fd, "text", 1500);
  if (text.length < 5) return { error: "Write what they said." };
  if (/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/.test(text)) return { error: "There is a phone number in it. Leave it out: private details do not belong here." };
  const typed = s(fd, "url", 500);
  const url = typed ? cleanLink(platform, typed) : undefined;
  if (url === null) return { error: `This is not a link on ${platformNames[platform]}.` };
  const to = passedTo(kind);
  if (to && !url) return { error: "Paste the link, so that the other desk can find it." };
  const r: SocialReply = { id: newId(), replyNo: await number("socialReply", "RQ"), place, kind, platform, url, text, status: to ? "passed" : "open", createdAt: now(), createdBy: u.name, log: [], updatedAt: now() };
  line(r, u.name, "Written down.");
  await addRecord("reply", r);
  await log(u, "reply", r.replyNo);
  return { ok: true, id: r.id };
}

/** answer = write or approve the answer; done = it was posted; close = nothing has to be said. */
export async function stepSocialReply(fd: FormData): Promise<SocialResult> {
  const u = await start();
  if (!u) return { error: NO };
  const step = s(fd, "step", 10);
  const text = s(fd, "answer", 1500);
  const r = await updateRecord("reply", s(fd, "id", 40), (x) => {
    const team = desksOf(u).includes(answersFor(x.place));
    const head = approves(u).includes(answersFor(x.place));
    if (x.kind !== "question") return NO;
    if (step === "answer") {
      if (!(x.status === "check" ? head : team && x.status === "open")) return "Someone already answered this. Look at it again.";
      if (text.length < 2) return "Write the answer.";
      x.answer = text;
      x.status = head ? "ready" : "check";
      if (head) x.readyAt = now();
      return line(x, u.name, head ? "Answer approved." : "Answer written.");
    }
    if (step === "done") {
      if (!postsFor(u, x.place) || x.status !== "ready") return NO;
      x.status = "done";
      x.doneAt = now();
      return line(x, u.name, "Answer posted.");
    }
    if (step === "close") {
      if (!team || !["open", "check"].includes(x.status)) return NO;
      x.status = "closed";
      x.doneAt = now();
      return line(x, u.name, "No answer needed.");
    }
    return NO;
  });
  if ("error" in r) return r;
  await log(u, `reply_${step}`, r.record.replyNo);
  return { ok: true };
}

/** The Fact check desk or the Legal Wing takes up what the Social Media Wing sent. */
export async function takePassedReply(fd: FormData): Promise<SocialResult> {
  const u = await requireAdmin();
  if (!(await moreOn())) return { error: NO };
  const note = s(fd, "note", 300);
  const r = await updateRecord("reply", s(fd, "id", 40), (x) => {
    if (!takesPassed(u, x)) return NO;
    if (x.status !== "passed") return "Someone already took this up.";
    x.status = "taken";
    x.doneAt = now();
    x.note = note || undefined;
    line(x, u.name, "Taken up.");
  });
  if ("error" in r) return r;
  await log(u, "reply_taken", r.record.replyNo);
  return { ok: true };
}

/* ---------- ready answers ---------- */

export async function saveSocialAnswer(fd: FormData): Promise<SocialResult> {
  const u = await start();
  if (!u) return { error: NO };
  const title = s(fd, "title", 120);
  const te = s(fd, "te", 1500);
  const en = s(fd, "en", 1500);
  if (title.length < 3) return { error: "Write the question in a few words." };
  if (!te && !en) return { error: "Write the answer in Telugu or in English." };
  // A changed answer must be approved again. A lead approves by saving.
  const change = (x: SocialAnswer) => {
    if (!desksOf(u).includes(x.from)) return NO;
    const head = approves(u).includes(x.from);
    Object.assign(x, { title, te, en, updatedAt: now(), approvedBy: head ? u.name : undefined, approvedAt: head ? now() : undefined });
  };
  const id = s(fd, "id", 40);
  if (id) {
    const r = await updateRecord("answer", id, change);
    if ("error" in r) return r;
  } else {
    const x: SocialAnswer = { id: newId(), from: s(fd, "from", 5) as Desk, title, te, en, createdBy: u.name, updatedAt: now() };
    const error = change(x);
    if (error) return { error };
    await addRecord("answer", x);
  }
  await log(u, "answer", title);
  return { ok: true };
}

export async function deleteSocialAnswer(fd: FormData): Promise<SocialResult> {
  const u = await start();
  const x = u && (await getRecord("answer", s(fd, "id", 40)));
  if (!u || !x || !approves(u).includes(x.from)) return { error: NO };
  await deleteRecord("answer", x.id);
  await log(u, "answer_delete", x.title);
  return { ok: true };
}

/** Adds the first drafts of the ready answers. Nobody can use one before a lead approves it. */
export async function addAnswerStarters(): Promise<SocialResult> {
  const u = await start();
  const from = u && approves(u)[0];
  if (!u || !from) return { error: NO };
  const have = new Set((await listRecords("answer")).map((x) => x.title));
  for (const a of answerStarters) if (!have.has(a.title)) await addRecord("answer", { ...a, id: newId(), from, createdBy: "First draft", updatedAt: now() });
  await log(u, "answer_starters", from);
  return { ok: true };
}

/* ---------- weekly numbers ---------- */

/** Followers and views of a place's accounts, typed once a week. */
export async function saveSocialNumbers(fd: FormData): Promise<SocialResult> {
  const u = await start();
  const place = s(fd, "place", 200);
  if (!u || !(postsFor(u, place) || keepsAccounts(u, place))) return { error: NO };
  const thisWeek = mondayOf(dayIST());
  const week = s(fd, "week", 10);
  if (week !== thisWeek && week !== addDays(thisWeek, -7)) return { error: "Numbers can be written for this week or the week before." };
  if (place !== "main" && !(await getRecord("place", place))) return { error: "Add the accounts of this place first." };
  const accounts: Partial<Record<Platform, { followers?: number; views?: number }>> = {};
  for (const k of platformKeys) {
    const followers = readCount(s(fd, `followers-${k}`, 15));
    const views = readCount(s(fd, `views-${k}`, 15));
    if (followers === null || views === null) return { error: `Write the numbers of ${platformNames[k]} with digits only, such as 1250.` };
    if (followers !== undefined || views !== undefined) accounts[k] = { followers, views };
  }
  if (!Object.keys(accounts).length) return { error: "Write at least one number." };
  await changeNumbers(place, week, (n) => {
    n.accounts = accounts;
    n.by = u.name;
    n.at = now();
  });
  await log(u, "numbers", `${place} ${week}`);
  return { ok: true };
}
