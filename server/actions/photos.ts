import { requireAdmin, can, inScope } from "../auth";
import { tx, read, audit, now } from "../db";
import { addPhoto, deletePhotos, photoIn, photosOn } from "../photos";
import { mobileSchema } from "@/lib/validation";
import { limited, type ErrorKey } from "./public";

export type PhotoResult = { ok: true } | { ok: false; error: ErrorKey; field?: string };

/** A member adds or changes their photo on /photo. It never says who the member is, and waits for a check by the team. */
export async function submitPhotoAction(_: PhotoResult | null, fd: FormData): Promise<PhotoResult> {
  if (await limited("photo", 10, 15 * 60 * 1000)) return { ok: false, error: "rate" };
  const memberNo = String(fd.get("memberNo") || "").trim().toUpperCase().slice(0, 30);
  const mobile = mobileSchema.safeParse(String(fd.get("mobile") || ""));
  if (!mobile.success) return { ok: false, error: "mobile", field: "mobile" };
  const data = photoIn(fd);
  if (!data) return { ok: false, error: "photo", field: "photo" };
  if (fd.get("consentPhoto") !== "on") return { ok: false, error: "photoConsent", field: "photo" };
  if (!(await photosOn())) return { ok: false, error: "photoOff" };
  const match = (m: { memberNo: string; mobile: string; status: string }) => m.memberNo === memberNo && m.mobile === mobile.data && m.status !== "rejected";
  const id = await read((db) => db.members.find(match)?.id);
  if (!id || !(await addPhoto(id, data, match))) return { ok: false, error: "memberMatch" };
  return { ok: true };
}

export type StaffPhotoResult = { ok?: string; error?: string } | null;

/** Staff add a photo the member gave them (in person or on WhatsApp). */
export async function staffAddPhoto(_: StaffPhotoResult, fd: FormData): Promise<StaffPhotoResult> {
  const u = await requireAdmin();
  if (!can.verify(u)) return { error: "Your role cannot change photos." };
  const data = photoIn(fd);
  if (!data) return { error: "Choose a photo first." };
  if (fd.get("consentPhoto") !== "on") return { error: "Tick that the member agreed." };
  if (!(await photosOn())) return { error: "Photos are not switched on yet." };
  const done = await addPhoto(String(fd.get("id") || ""), data, (m) => inScope(u, m), u);
  return done ? { ok: "Photo saved." } : { error: "This member is not in your area." };
}

/** Accept or refuse the photo that is waiting, or remove the member's photos. */
export async function decidePhoto(_: StaffPhotoResult, fd: FormData): Promise<StaffPhotoResult> {
  const u = await requireAdmin();
  if (!can.verify(u)) return { error: "Your role cannot change photos." };
  const id = String(fd.get("id") || "");
  const photoId = String(fd.get("photoId") || "");
  const decision = String(fd.get("decision"));
  const gone: (string | undefined)[] = [];
  const result = await tx((db): StaffPhotoResult => {
    const m = db.members.find((x) => x.id === id);
    if (!m || !inScope(u, m)) return { error: "This member is not in your area." };
    let ok: string;
    if (decision === "remove") {
      if (!m.photo && !m.photoNew) return { error: "There is no photo to remove." };
      gone.push(m.photo?.id, m.photoNew?.id);
      delete m.photo;
      delete m.photoNew;
      m.consent.photo = null;
      ok = "Photo deleted.";
    } else {
      // The member may have sent another one since the page was opened: decide only about the photo that was seen.
      if (!m.photoNew || m.photoNew.id !== photoId) return { error: "This photo has changed. Reload the page and look again." };
      if (decision === "accept") {
        gone.push(m.photo?.id);
        m.photo = { ...m.photoNew, by: u.name };
        ok = `${m.name}'s photo is accepted.`;
      } else if (decision === "refuse") {
        if (!m.photo) m.consent.photo = null;
        gone.push(m.photoNew.id);
        ok = `The photo is deleted. Ask ${m.name} for another one from their member page.`;
      } else return { error: "Choose what to do with the photo." };
      delete m.photoNew;
    }
    m.updatedAt = now();
    audit(db, { actor: u.email, action: `photo.${decision}`, target: m.memberNo });
    return { ok };
  });
  await deletePhotos(gone);
  return result;
}
