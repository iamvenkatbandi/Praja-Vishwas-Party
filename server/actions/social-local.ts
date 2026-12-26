import { randomBytes } from "node:crypto";
import { newId, now } from "../db";
import { addRecord, deleteRecord, getRecord, listElections, listRecords, listShares, localByCode, localsOn, updateRecord, updateShare } from "../social";
import { limited } from "./public";
import { MIN_LINE, NO, isDay, log, me, s, sameLine, type SocialResult } from "./social-shared";
import { localPage, type LocalPage } from "../views/social-local";
import { appsFor, heldBy, inWeek, keepsLocals, localApps, localKey, localName, reachesLocal, setsElection, votingEnds, type LocalApp, type SocialElection, type SocialLocal } from "@/lib/social-local";
import { isValidDistrict } from "@/lib/places";
import { dayIST } from "@/lib/legal";
import { cleanLink, tidyName } from "@/lib/social";
import { platformNames } from "@/lib/social-map";

/*
 * Mandals, villages and election time in the control room, and the phone page that a mandal or village opens with its secret link.
 */

const NOT_ON = "This part needs its database step first.";
const newCode = () => randomBytes(18).toString("base64url"); // 24 letters that nobody can guess

/** Adds a mandal or village with its Instagram and X accounts, or changes it. A new one gets its link at once. */
export async function saveSocialLocal(fd: FormData): Promise<SocialResult> {
  const u = await me();
  if (!u) return { error: NO };
  if (!(await localsOn())) return { error: NOT_ON };
  const id = s(fd, "id", 40);
  const old = id ? await getRecord("local", id) : null;
  const place = old?.place ?? s(fd, "place", 200);
  if ((id && !old) || !keepsLocals(u, place) || !(await getRecord("place", place))) return { error: NO };
  const mandal = tidyName(s(fd, "mandal", 80));
  const village = tidyName(s(fd, "village", 80)) || undefined;
  const person = s(fd, "person", 80);
  if (mandal.length < 2) return { error: "Write the mandal." };
  if (fd.get("level") === "village" && !village) return { error: "Write the village." };
  if (person.length < 2) return { error: "Write who posts there." };
  const accounts: SocialLocal["accounts"] = {};
  for (const k of localApps) {
    const handle = s(fd, `handle-${k}`, 80);
    const typed = s(fd, `url-${k}`, 500);
    const url = typed ? cleanLink(k, typed) : undefined;
    if (url === null) return { error: `The ${platformNames[k]} link does not go to ${platformNames[k]}.` };
    if (url && !handle) return { error: `Write the name of the ${platformNames[k]} account.` };
    if (handle) accounts[k] = { handle, url };
  }
  if (fd.get("trained") !== "on") return { error: "Tick that the person was trained. Only trained people get the page." };
  const same = (x: SocialLocal) => x.id !== id && sameLine(x.mandal) === sameLine(mandal) && sameLine(x.village ?? "") === sameLine(village ?? "");
  if ((await listRecords("local", "place", [place])).some(same)) return { error: "This one is already in the list. Open it there to change it." };
  if (!old) {
    const x: SocialLocal = { id: newId(), place, mandal, village, person, accounts, code: newCode(), trainedBy: u.name, createdAt: now(), updatedAt: now() };
    await addRecord("local", x);
    await log(u, "local_add", `${place} ${localName(x)}`);
    return { ok: true, id: x.id };
  }
  const r = await updateRecord("local", id, (x) => {
    // Somebody else posts now, so the one before must not keep the page.
    if (sameLine(x.person) !== sameLine(person) && x.code) x.code = newCode();
    if (sameLine(x.person) !== sameLine(person)) x.trainedBy = u.name;
    Object.assign(x, { mandal, village, person, accounts, updatedAt: now() } satisfies Partial<SocialLocal>);
  });
  if ("error" in r) return r;
  await log(u, "local_change", `${place} ${localName(r.record)}`);
  return { ok: true, id };
}

/** Makes a new link, which stops the old one, or switches the link off. */
export async function setLocalLink(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const x = u && (await localsOn()) ? await getRecord("local", s(fd, "id", 40)) : null;
  if (!u || !x || !keepsLocals(u, x.place)) return { error: NO };
  const off = fd.get("what") === "off";
  const r = await updateRecord("local", x.id, (y) => {
    y.code = off ? undefined : newCode();
    delete y.openedAt;
    y.updatedAt = now();
  });
  if ("error" in r) return r;
  await log(u, off ? "local_link_off" : "local_link_new", `${x.place} ${localName(x)}`);
  return { ok: true };
}

export async function deleteSocialLocal(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const x = u && (await localsOn()) ? await getRecord("local", s(fd, "id", 40)) : null;
  if (!u || !x || !keepsLocals(u, x.place)) return { error: NO };
  await deleteRecord("local", x.id);
  await log(u, "local_delete", `${x.place} ${localName(x)}`);
  return { ok: true };
}

/** Notes for a mandal or village that a stopped post is down, for example after a call. */
export async function markLocalDown(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const x = u && (await localsOn()) ? await getRecord("local", s(fd, "local", 40)) : null;
  const p = x && (await getRecord("post", s(fd, "id", 40)));
  if (!u || !x || !p || p.status !== "stopped" || !keepsLocals(u, x.place)) return { error: NO };
  const r = await updateShare(p.id, localKey(x.id), (y) => (Object.keys(y.links).length ? void (y.downAt = now()) : "It was not posted there."));
  if ("error" in r) return r;
  await log(u, "local_down", `${p.postNo} ${x.place} ${localName(x)}`);
  return { ok: true };
}

/* ---------- election time ---------- */

/** Switches election time on for an area, or changes its day and rules. */
export async function saveSocialElection(fd: FormData): Promise<SocialResult> {
  const u = await me();
  if (!u) return { error: NO };
  if (!(await localsOn())) return { error: NOT_ON };
  const id = s(fd, "id", 40);
  const name = s(fd, "name", 100);
  const day = s(fd, "day", 10);
  const end = s(fd, "end", 5);
  const areas = [...new Set(fd.getAll("areas").map((a) => String(a).slice(0, 200)))].slice(0, 200);
  if (name.length < 3) return { error: "Write which election it is." };
  if (!areas.length) return { error: "Choose where people vote." };
  for (const a of areas) {
    const [state, district, constituency] = a.split("/");
    if ((state !== "AP" && state !== "TG") || (district !== undefined && !isValidDistrict(state, district)) || (constituency !== undefined && !(await getRecord("place", a)))) return { error: "Choose where people vote." };
  }
  if (!setsElection(u, areas)) return { error: NO };
  if (!isDay(day)) return { error: "Choose the voting day." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) return { error: "Write when voting ends." };
  if (votingEnds({ day, end }) <= Date.now()) return { error: "This time has already passed. Check the voting day." };
  const lawyer = s(fd, "lawyer", 80) || undefined;
  const wide = fd.get("wide") === "on";
  if (!id) {
    const x: SocialElection = { id: newId(), name, areas, day, end, wide, lawyer, lawyerAt: lawyer && now(), createdAt: now(), createdBy: u.name, updatedAt: now() };
    await addRecord("election", x);
    await log(u, "election_on", `${name}, ${day} ${end}`);
    return { ok: true, id: x.id };
  }
  const r = await updateRecord("election", id, (x) => {
    if (!setsElection(u, x.areas)) return NO;
    Object.assign(x, { name, areas, day, end, wide, lawyer, lawyerAt: !lawyer ? undefined : lawyer === x.lawyer ? x.lawyerAt : now(), updatedAt: now() } satisfies Partial<SocialElection>);
  });
  if ("error" in r) return r;
  await log(u, "election_change", `${name}, ${day} ${end}`);
  return { ok: true, id };
}

/** Switches election time off. Posts may go out again at once. */
export async function endSocialElection(fd: FormData): Promise<SocialResult> {
  const u = await me();
  const x = u && (await localsOn()) ? await getRecord("election", s(fd, "id", 40)) : null;
  if (!u || !x || !setsElection(u, x.areas)) return { error: NO };
  await deleteRecord("election", x.id);
  await log(u, "election_off", `${x.name}, ${x.day} ${x.end}`);
  return { ok: true };
}

/* ---------- the phone page, without a login ---------- */

export type LocalError = "rate" | "gone" | "held" | "post" | "stopped" | "short" | "same" | "lineFirst" | "link";
export type LocalResult = { ok: true; page: LocalPage } | { ok: false; error: LocalError; page?: LocalPage };

/** What a mandal or village posts today. Phones often share one address, so the limit is wide; the code itself cannot be guessed. */
export async function openLocalPage(fd: FormData): Promise<LocalResult> {
  if (await limited("local", 600, 15 * 60 * 1000)) return { ok: false, error: "rate" };
  const x = await localByCode(s(fd, "code", 40));
  if (!x) return { ok: false, error: "gone" };
  if (x.openedAt !== dayIST()) await updateRecord("local", x.id, (y) => void (y.openedAt = dayIST()));
  return { ok: true, page: await localPage(x) };
}

/** Saves the supporter's own line, the link of their post, or that a stopped post was taken down. */
export async function saveLocalShare(fd: FormData): Promise<LocalResult> {
  if (await limited("local", 600, 15 * 60 * 1000)) return { ok: false, error: "rate" };
  const x = await localByCode(s(fd, "code", 40));
  if (!x) return { ok: false, error: "gone" };
  const fail = async (error: LocalError): Promise<LocalResult> => ({ ok: false, error, page: await localPage(x) });
  const p = await getRecord("post", s(fd, "id", 40));
  if (!p || !reachesLocal(p, x.place)) return fail("post");
  const key = localKey(x.id);
  const what = s(fd, "what", 10);
  let error: LocalError | undefined;
  const change = (fn: Parameters<typeof updateShare>[2]) => updateShare(p.id, key, fn);
  if (what === "down") {
    if (p.status !== "stopped" || !(await listShares({ postId: p.id })).some((y) => y.place === key)) return fail("post");
    await change((y) => void (y.downAt = now()));
    return { ok: true, page: await localPage(x) };
  }
  if (p.status === "stopped") return fail("stopped");
  if (p.status !== "approved" || !inWeek(p.day)) return fail("post");
  if (heldBy(await listElections(), x.place)) return fail("held");
  if (what === "line") {
    const text = s(fd, "line", 300);
    if (text.length < MIN_LINE) return fail("short");
    await change((y, others) => {
      if (others.some((o) => sameLine(o) === sameLine(text))) return (error = "same");
      y.line = text;
    });
  } else {
    const k = s(fd, "platform", 12) as LocalApp;
    if (what !== "link" || !appsFor(p).includes(k)) return fail("post");
    const url = cleanLink(k, s(fd, "url", 500));
    if (!url) return fail("link");
    await change((y) => {
      if (!y.line) return (error = "lineFirst");
      y.links[k] = { url, at: now(), by: `${x.person}, ${localName(x)}` };
    });
    if (!error) await updateRecord("local", x.id, (y) => void (y.lastAt = now()));
  }
  return error ? fail(error) : { ok: true, page: await localPage(x) };
}

