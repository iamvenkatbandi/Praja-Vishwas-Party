import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import type { ViewData } from "@server/views";
import { addSeat, formNriCommittee } from "@/actions";
import AppointForm from "./AppointForm";
import { btn, cx, input, primary } from "./ui";

/* Pieces shared by the NRI Wing page and its country pages. */

export type Part = NonNullable<ViewData<"admin.nriwing">["wing"]>;
type Seat = Part["seats"][number];

export const CITY = "City Coordinator, ";
export const CONTACT = "Country Contact, ";

/** One seat: who holds it, and the box to appoint or change them (none while on hold). */
export function SeatRow({ part, seat: s, title, held }: { part: Part; seat: Seat; title?: string; held?: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
      <div className="min-w-[150px] flex-1 text-sm">
        <p className="font-semibold text-ink">{title ?? s.title}</p>
        {s.name ? (
          <p className="text-xs text-muted">
            {s.memberId ? <Link href={`/admin/members/${s.memberId}`} className="font-medium text-teal-700 hover:text-teal-900">{s.name}</Link> : <span className="font-medium text-ink">{s.name}</span>}
            {s.memberNo ? `, ${s.memberNo}` : ", not a member yet"}
          </p>
        ) : (
          <p className="text-xs text-gold-600">{held ? "On hold" : "Nobody yet"}</p>
        )}
      </div>
      {part.canEdit && !held && <AppointForm committeeId={part.id} seat={s} />}
    </li>
  );
}

export function Filled({ part }: { part: Part }) {
  const filled = part.seats.filter((s) => s.name).length;
  return <span className="text-xs tabular-nums text-muted">{filled} of {part.seats.length} appointed</span>;
}

export function More({ part }: { part: Part }) {
  return (
    <Link href={`/admin/organisation/committees/${part.id}`} className="text-xs font-semibold text-teal-700 hover:text-teal-900">
      {part.canEdit ? "Letters and more" : "Open"}
    </Link>
  );
}

/** A one-box form: a place name, then a button. */
function PlaceForm({ label, placeholder, button, run }: { label: string; placeholder: string; button: string; run: (place: string) => Promise<string | undefined> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const place = String(new FormData(form).get("place") || "").trim();
    if (!place) return;
    setBusy(true);
    setError("");
    try {
      const err = await run(place);
      if (err) setError(err);
      else form.reset();
    } catch {
      setError("Not saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-2">
      <div className="flex gap-2">
        <input name="place" required maxLength={50} placeholder={placeholder} aria-label={label} className={cx(input, "w-full min-w-0")} />
        <button disabled={busy} className={cx(btn, primary, "shrink-0 px-3")}><Plus className="size-4" /> {busy ? "Saving…" : button}</button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </form>
  );
}

/** Adds a one-person seat for a place: a Country Contact on a region, or a City Coordinator on a country. */
export function AddPlaceSeat({ part, prefix, placeholder, button }: { part: Part; prefix: string; placeholder: string; button: string }) {
  return (
    <PlaceForm label={`${button}, ${part.name}`} placeholder={placeholder} button={button} run={async (place) => {
      if (part.seats.some((s) => s.title.toLowerCase() === (prefix + place).toLowerCase())) return `${place} is already added.`;
      const fd = new FormData();
      fd.set("committeeId", part.id);
      fd.set("title", prefix + place);
      await addSeat(fd);
    }} />
  );
}

/** Forms a committee for a place: a country under a region, or a city under a country. */
export function FormPlaceCommittee({ parentId, placeholder, button }: { parentId: string; placeholder: string; button: string }) {
  return (
    <PlaceForm label={button} placeholder={placeholder} button={button} run={async (place) => {
      const fd = new FormData();
      fd.set("parentId", parentId);
      fd.set("place", place);
      const r = await formNriCommittee(fd);
      return r?.error;
    }} />
  );
}

export function HoldNote() {
  return (
    <p className="my-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      <b>On hold until a lawyer advises.</b> These countries ban political parties, so nobody can be appointed here and no new seats or committees can be added.
    </p>
  );
}
