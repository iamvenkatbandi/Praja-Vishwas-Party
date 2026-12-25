import { useState, type FormEvent } from "react";
import { askResearch } from "@/actions";
import { NOT_SAVED } from "./deskWords";
import { btn, cx, input, primary } from "./ui";

/** Asks the Research Team to find something out, from the Research page or from inside a script. */
export default function AskResearch({ scriptId, onDone }: { scriptId?: string; onDone?: () => void }) {
  const [v, setV] = useState({ title: "", question: "", due: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await askResearch({ ...v, scriptId });
      if (!r) return;
      if (!r.ok) return setError(r.error);
      setV({ title: "", question: "", due: "" });
      onDone?.();
    } catch {
      setError(NOT_SAVED);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-[13px] text-muted">What do you need to know?
        <input required value={v.title} maxLength={200} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="e.g. Unpaid crop loss claims in our district" className={cx(input, "mt-0.5 block w-full")} />
      </label>
      <label className="block text-[13px] text-muted">Details, if any
        <textarea value={v.question} maxLength={2000} rows={3} onChange={(e) => setV({ ...v, question: e.target.value })} className={cx(input, "mt-0.5 block w-full")} />
      </label>
      <label className="block text-[13px] text-muted">Needed by
        <input type="date" value={v.due} onChange={(e) => setV({ ...v, due: e.target.value })} className={cx(input, "mt-0.5 block")} />
      </label>
      {error && <p role="alert" className="text-[13px] font-semibold text-red-700">{error}</p>}
      <button disabled={busy} className={cx(btn, primary)}>{busy ? "Sending…" : "Send to the Research Team"}</button>
    </form>
  );
}
