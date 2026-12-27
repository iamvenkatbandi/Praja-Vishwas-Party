import { useState } from "react";
import { Check, Copy, Printer } from "lucide-react";
import { btn, cx, secondary } from "./ui";

/* Buttons of the report pages. */

export function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={cx(btn, secondary)} onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>
      {done ? <Check className="size-4" /> : <Copy className="size-4" />} {done ? "Copied" : "Copy"}
    </button>
  );
}
export const PrintButton = () => <button type="button" onClick={() => window.print()} className={cx(btn, secondary)}><Printer className="size-4" /> Print</button>;
