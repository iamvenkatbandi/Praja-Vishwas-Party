import { useState, type FormEvent } from "react";
import { assignSeat } from "@/actions";
import { btn, cx, input, secondary } from "./ui";

/** Puts a person in one seat of a committee or team, or empties it. */
export default function AppointForm({ committeeId, seat }: { committeeId: string; seat: { id: string; title: string; name?: string; memberNo?: string } }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const now = seat.memberNo || seat.name || "";

  // Not a form action: React would clear the box after a mistake.
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setError((await assignSeat(new FormData(e.currentTarget)))?.error || "");
    } catch {
      setError("Not saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="w-full sm:w-auto">
      <input type="hidden" name="committeeId" value={committeeId} />
      <input type="hidden" name="seatId" value={seat.id} />
      <div className="flex gap-2">
        <input key={now} name="person" defaultValue={now} aria-label={`Person for ${seat.title}`} placeholder="Member no., mobile or name" maxLength={80} className={cx(input, "w-full min-w-0 sm:w-56")} />
        <button disabled={busy} className={cx(btn, secondary, "shrink-0 px-3")}>{busy ? "Saving…" : now ? "Save" : "Appoint"}</button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </form>
  );
}
