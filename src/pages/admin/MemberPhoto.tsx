import { useActionState, useState, type ReactNode } from "react";
import en from "@/content/en";
import type { MemberPhoto as Ref } from "@/lib/types";
import { decidePhoto, staffAddPhoto, type StaffPhotoResult } from "@/actions";
import PhotoField from "@/components/forms/PhotoField";
import { whatsappShare } from "@/lib/referral";
import { btn, cx, fmtDate, primary, secondary } from "./ui";

export const photoUrl = (id: string) => `/api/admin/photos/${id}`;
const small = "min-h-8 px-3 py-1 text-xs";
const danger = "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100";

type Act = (prev: StaffPhotoResult, fd: FormData) => Promise<StaffPhotoResult>;

function Step({ id, act, onDone, children, className }: { id: string; act: Act; onDone: (text: string) => void; children: ReactNode; className?: string }) {
  const [state, action, pending] = useActionState(async (prev: StaffPhotoResult, fd: FormData) => {
    try {
      const r = await act(prev, fd);
      if (r?.ok) onDone(r.ok);
      return r;
    } catch {
      return { error: "This was not saved. Check your connection and try again." };
    }
  }, null);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <fieldset disabled={pending} className={cx("min-w-0", className)}>{children}</fieldset>
      {state?.error && <p role="alert" className="mt-2 text-[13px] font-medium text-red-700">{state.error}</p>}
    </form>
  );
}

const Picture = ({ id, alt }: { id: string; alt: string }) => <img src={photoUrl(id)} alt={alt} className="size-28 shrink-0 rounded-full bg-paper object-cover ring-1 ring-line" />;

/** A photo that waits for a check, next to the one in use, if any. */
export function PhotoCheck({ id, name, photo, photoNew, onDone }: { id: string; name: string; photo?: Ref; photoNew: Ref; onDone: (text: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-md border border-gold-500/40 bg-gold-50 p-3 text-sm">
      <Picture id={photoNew.id} alt={`New photo of ${name}`} />
      {photo && <figure className="text-center text-[12px] text-muted"><img src={photoUrl(photo.id)} alt={`Present photo of ${name}`} className="mx-auto size-16 rounded-full object-cover ring-1 ring-line" />Present photo</figure>}
      <div className="min-w-48 flex-1">
        <p className="font-semibold">New photo, {fmtDate(photoNew.at)}</p>
        <p className="mt-1 text-[13px] text-muted">Is it one clear face, and is it {name}? Anyone who knows the member number and mobile can send a photo, so compare it on a WhatsApp video call or with someone who knows them.</p>
        <Step id={id} act={decidePhoto} onDone={onDone} className="mt-2 flex flex-wrap gap-2">
          <input type="hidden" name="photoId" value={photoNew.id} />
          <button name="decision" value="accept" className={cx(btn, primary, small)}>Accept</button>
          <button name="decision" value="refuse" className={cx(btn, danger, small)}>Refuse and delete</button>
        </Step>
      </div>
    </div>
  );
}

const askText = (m: { name: string; memberNo: string; language: string }) =>
  m.language === "te"
    ? `నమస్కారం ${m.name} గారు, మీ ప్రజా విశ్వాస్ పార్టీ సభ్యత్వ కార్డు కోసం మీ ఫోటోను ఇక్కడ జోడించండి: ${window.location.origin}/te/photo?no=${m.memberNo}\nమేము ఎప్పుడూ ఆధార్, OTP లేదా డబ్బు అడగం.`
    : `Namaste ${m.name}, please add your photo for your Praja Vishwas Party membership card here: ${window.location.origin}/en/photo?no=${m.memberNo}\nWe never ask for Aadhaar, an OTP or money.`;

/** The photo on a member's page: check a new one, add one, ask the member for one, or delete it. */
export default function MemberPhoto({ m, canEdit, canMessage }: { m: { id: string; name: string; memberNo: string; mobile: string; language: string; status: string; photo?: Ref; photoNew?: Ref }; canEdit: boolean; canMessage: boolean }) {
  const [mode, setMode] = useState<"" | "add" | "remove">("");
  const [notice, setNotice] = useState("");
  const done = (text: string) => {
    setMode("");
    setNotice(text);
  };
  return (
    <div className="space-y-4 text-sm">
      {m.photo ? (
        <div className="flex items-center gap-4">
          <Picture id={m.photo.id} alt={`Photo of ${m.name}`} />
          <p className="text-muted">Used on the membership card.<br />Accepted by {m.photo.by}. Sent {fmtDate(m.photo.at)}.</p>
        </div>
      ) : !m.photoNew && <p className="text-muted">No photo yet. The membership card shows the initials.</p>}
      {m.photoNew && (canEdit ? <PhotoCheck id={m.id} name={m.name} photo={m.photo} photoNew={m.photoNew} onDone={done} /> : <p className="text-muted">A new photo is waiting for a check.</p>)}
      {notice && <p role="status" className="text-[13px] font-medium text-teal-800">{notice}</p>}
      <div className="flex flex-wrap gap-2">
        {canMessage && m.status !== "rejected" && !m.photoNew && (
          <a href={whatsappShare(askText(m), `91${m.mobile}`)} target="_blank" rel="noopener noreferrer" className={cx(btn, secondary, small)}>{m.photo ? "Ask for a newer photo on WhatsApp" : "Ask for a photo on WhatsApp"}</a>
        )}
        {canEdit && <button type="button" aria-expanded={mode === "add"} onClick={() => { setNotice(""); setMode(mode === "add" ? "" : "add"); }} className={cx(btn, secondary, small)}>{m.photo ? "Change photo" : "Add a photo"}</button>}
        {canEdit && (m.photo || m.photoNew) && <button type="button" aria-expanded={mode === "remove"} onClick={() => { setNotice(""); setMode(mode === "remove" ? "" : "remove"); }} className={cx(btn, danger, small)}>Delete photo</button>}
      </div>
      {mode === "add" && (
        <Step id={m.id} act={staffAddPhoto} onDone={done} className="space-y-4 rounded-md border border-line p-4">
          <p className="text-[13px] text-muted">For a photo the member gave you in person or on WhatsApp.</p>
          <PhotoField t={en.photo} consent="The member gave me this photo and agrees that the party keeps it and puts it on their membership card." />
          <button className={cx(btn, primary)}>Save photo</button>
        </Step>
      )}
      {mode === "remove" && (
        <Step id={m.id} act={decidePhoto} onDone={done} className="rounded-md border border-line p-4">
          <p className="mb-3">Delete every photo of {m.name}? This cannot be undone.</p>
          <button name="decision" value="remove" className={cx(btn, danger)}>Yes, delete</button>
        </Step>
      )}
    </div>
  );
}
