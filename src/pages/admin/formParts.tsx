import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { btn, cx, secondary } from "./ui";

export const statusLabel = { draft: "Draft", published: "Published", closed: "Off" } as const;
export const statusTone = { draft: "pending", published: "verified", closed: "closed" } as const;

/** The public address of a form. Opens in the visitor's language. */
export const formLink = (slug: string) => `${window.location.origin}/apply/${slug}`;

export function CopyLink({ url, compact }: { url: string; compact?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <span className={cx("inline-flex items-center gap-2 max-w-full", !compact && "w-full")}>
      <a href={url} target="_blank" rel="noreferrer" className={cx("truncate text-teal-700 hover:underline", compact ? "text-sm max-w-56" : "flex-1 font-medium")}>{url.replace(/^https?:\/\//, "")}</a>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(url).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}
        className={cx(btn, secondary, "min-h-8 px-2.5 py-1 text-xs shrink-0")}
      >
        {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{done ? "Copied" : "Copy"}
      </button>
    </span>
  );
}
