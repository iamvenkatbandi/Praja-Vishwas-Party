import { useState } from "react";
import Link from "@/components/Link";
import { setJoinBox } from "@/actions";
import { joinBoxes, volunteerBoxes, type JoinBox } from "@/lib/join-boxes";
import { Card, cx } from "./ui";

/** Switches for which boxes must be filled on the Join and Volunteer forms. Each switch saves at once. */
export default function JoinBoxes({ optional, canManage }: { optional: JoinBox[]; canManage: boolean }) {
  const [saving, setSaving] = useState<JoinBox | null>(null);
  const [failed, setFailed] = useState(false);

  async function flip(box: JoinBox, required: boolean) {
    setSaving(box);
    setFailed(false);
    try {
      await setJoinBox(box, required);
    } catch {
      setFailed(true);
    } finally {
      setSaving(null);
    }
  }

  const row = (box: JoinBox) => {
    const on = !optional.includes(box);
    return (
      <li key={box} className="flex items-center justify-between gap-3 rounded-md border border-line px-4 py-3">
        <span id={`box-${box}`} className="text-sm font-medium text-ink">{joinBoxes[box]}</span>
        <span className="flex shrink-0 items-center gap-2.5">
          <span className={cx("text-xs font-semibold", on ? "text-teal-700" : "text-muted")}>{saving === box ? "Saving…" : on ? "Required" : "Optional"}</span>
          {canManage && (
            <button
              type="button" role="switch" aria-checked={on} aria-labelledby={`box-${box}`} disabled={saving !== null} onClick={() => flip(box, !on)}
              className={cx("relative h-6 w-11 rounded-full transition disabled:opacity-60", on ? "bg-teal-700" : "bg-muted/40")}
            >
              <span className={cx("absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform", on && "translate-x-5")} />
            </button>
          )}
        </span>
      </li>
    );
  };
  const all = Object.keys(joinBoxes) as JoinBox[];
  const list = "grid gap-2 sm:grid-cols-2 xl:grid-cols-3";
  return (
    <Card
      title="Join and Volunteer forms: required boxes" className="mb-6" bodyClassName="space-y-5"
      actions={<Link href="/en/join" target="_blank" className="text-sm font-semibold text-teal-700 hover:underline">Open the Join form</Link>}
    >
      <p className="max-w-3xl text-sm text-muted">
        {canManage ? "Turn a box on to make it required, or off to make it optional. The website changes at once." : "Only the Founder can change these."}{" "}
        Name, mobile number, date of birth, state, district and the membership consent are always required. The referral code and the WhatsApp/SMS updates are always optional.
      </p>
      {failed && <p role="alert" className="text-sm font-medium text-red-700">That change was not saved. Please try again.</p>}
      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">On both forms</h3>
        <ul className={list}>{all.filter((b) => !volunteerBoxes.includes(b)).map(row)}</ul>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink">Only on the Volunteer form</h3>
        <ul className={list}>{volunteerBoxes.map(row)}</ul>
      </div>
    </Card>
  );
}
