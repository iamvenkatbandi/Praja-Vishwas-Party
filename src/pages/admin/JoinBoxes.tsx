import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Save } from "lucide-react";
import Link from "@/components/Link";
import { saveJoinOrder, setJoinBox } from "@/actions";
import { defaultJoinOrder, isJoinBox, joinFields, volunteerBoxes, type JoinBox, type JoinField } from "@/lib/join-boxes";
import { Card, btn, cx, primary, secondary } from "./ui";

const same = (a: JoinField[], b: JoinField[]) => a.join() === b.join();

/**
 * The boxes of the Join and Volunteer forms: which must be filled, and in what order they come. A switch saves at
 * once; a new order is saved with the button, so that visitors do not see it half done.
 */
export default function JoinBoxes({ optional, order: saved, canManage }: { optional: JoinBox[]; order: JoinField[]; canManage: boolean }) {
  const [draft, setDraft] = useState<JoinField[] | null>(null);
  const [drag, setDrag] = useState<JoinField | null>(null);
  const [saving, setSaving] = useState<JoinBox | "order" | null>(null);
  const [failed, setFailed] = useState(false);
  const order = draft ?? saved;
  const changed = !same(order, saved);

  async function run(what: JoinBox | "order", save: () => Promise<unknown>) {
    setSaving(what);
    setFailed(false);
    try {
      await save();
      if (what === "order") setDraft(null);
    } catch {
      setFailed(true);
    } finally {
      setSaving(null);
    }
  }

  function moveTo(key: JoinField, to: number) {
    const next = order.filter((k) => k !== key);
    next.splice(to, 0, key);
    setDraft(next);
  }

  return (
    <Card
      title="Join and Volunteer forms" className="mb-6" bodyClassName="space-y-4"
      actions={<Link href="/en/join" target="_blank" className="text-sm font-semibold text-teal-700 hover:underline">Open the Join form</Link>}
    >
      <div className="max-w-3xl space-y-1 text-sm text-muted">
        {canManage ? (
          <>
            <p><strong className="text-ink">Required or optional:</strong> use the switch. It is saved at once.</p>
            <p><strong className="text-ink">Order:</strong> use the arrows, or drag a row with the mouse. Then press Save order.</p>
          </>
        ) : <p>Only the Founder can change these.</p>}
        <p>The membership consent (required) and the WhatsApp/SMS updates (optional) always come last.</p>
      </div>
      <ol className="max-w-3xl divide-y divide-line rounded-md border border-line">
        {order.map((key, i) => {
          const box = isJoinBox(key) ? key : null;
          const on = box ? !optional.includes(box) : key !== "ref";
          return (
            <li
              key={key} draggable={canManage && !saving}
              onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", key); setDrag(key); }}
              onDragEnter={() => { if (drag && drag !== key) moveTo(drag, i); }}
              onDragOver={(e) => { if (drag) e.preventDefault(); }}
              onDrop={(e) => e.preventDefault()}
              onDragEnd={() => setDrag(null)}
              className={cx("flex flex-wrap items-center gap-x-3 gap-y-2 bg-white px-3 py-2.5", drag === key && "bg-teal-50")}
            >
              {canManage && <GripVertical aria-hidden className="hidden size-4 shrink-0 cursor-grab text-muted sm:block" />}
              <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted">{i + 1}</span>
              <span className="min-w-0 flex-1 text-sm font-medium text-ink">
                <span id={`box-${key}`}>{joinFields[key]}</span>
                {box && volunteerBoxes.includes(box) && <span className="block text-xs font-normal text-muted">Only on the Volunteer form</span>}
              </span>
              <span className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
                <span className={cx("text-xs font-semibold", on ? "text-teal-700" : "text-muted")}>
                  {saving === key ? "Saving…" : box ? (on ? "Required" : "Optional") : on ? "Always required" : "Always optional"}
                </span>
                {canManage && box && (
                  <button
                    type="button" role="switch" aria-checked={on} aria-labelledby={`box-${key}`} disabled={saving !== null} onClick={() => run(box, () => setJoinBox(box, !on))}
                    className={cx("relative h-6 w-11 rounded-full transition disabled:opacity-60", on ? "bg-teal-700" : "bg-muted/40")}
                  >
                    <span className={cx("absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform", on && "translate-x-5")} />
                  </button>
                )}
                {canManage && (
                  <>
                    <button type="button" onClick={() => moveTo(key, i - 1)} disabled={i === 0 || saving !== null} aria-label={`Move ${joinFields[key]} up`} className={cx(btn, secondary, "min-h-8 px-2 py-1")}><ArrowUp className="size-4" /></button>
                    <button type="button" onClick={() => moveTo(key, i + 1)} disabled={i === order.length - 1 || saving !== null} aria-label={`Move ${joinFields[key]} down`} className={cx(btn, secondary, "min-h-8 px-2 py-1")}><ArrowDown className="size-4" /></button>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {failed && <p role="alert" className="text-sm font-medium text-red-700">That change was not saved. Please try again.</p>}
      {canManage && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={!changed || saving !== null} onClick={() => run("order", () => saveJoinOrder(order))} className={cx(btn, primary)}><Save className="size-4" />{saving === "order" ? "Saving…" : "Save order"}</button>
          {changed && <button type="button" disabled={saving !== null} onClick={() => setDraft(null)} className={cx(btn, secondary)}>Undo changes</button>}
          {!same(order, defaultJoinOrder) && <button type="button" disabled={saving !== null} onClick={() => setDraft(defaultJoinOrder)} className={cx(btn, secondary)}>Use the original order</button>}
          {changed && <span className="text-sm font-medium text-gold-600">The new order is not saved yet.</span>}
        </div>
      )}
    </Card>
  );
}
