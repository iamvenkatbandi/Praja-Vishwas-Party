import { ExternalLink } from "lucide-react";
import { takePassedReply } from "@/actions";
import { useView } from "@/lib/api";
import type { PassedTo } from "@/lib/social-more";
import { platformNames } from "@/lib/social-map";
import { Field } from "./deskParts";
import { ActForm } from "./legalParts";
import { Card, cx, fmtDate, input } from "./ui";

/** What the Social Media Wing sent to the Fact check desk (false news) or the Legal Wing (fake accounts and threats). */
export default function SocialPassed({ to }: { to: PassedTo }) {
  const { list } = useView("admin.socialpassed", { to });
  if (!list.length) return null;
  const facts = to === "facts";
  return (
    <Card title={`From the Social Media Wing (${list.length})`} className={facts ? "mb-5" : undefined}>
      <p className="mb-3 text-sm text-muted">{facts ? "False news that people found. Take it up, then write the answer here as a new release." : "Fake accounts and threats that people found. Take it up, and write it down as a case if it needs one."}</p>
      <ul className="divide-y divide-line">
        {list.map((r) => (
          <li key={r.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 basis-72 text-sm">
              <p className="whitespace-pre-wrap break-words">{r.text}</p>
              <p className="mt-1 flex flex-wrap gap-x-3 text-[13px] text-muted">{r.replyNo} · {fmtDate(r.createdAt)}{r.url && <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-teal-700 underline">Open it on {platformNames[r.platform]} <ExternalLink className="size-3.5" /></a>}</p>
            </div>
            <ActForm run={takePassedReply} hidden={{ id: r.id }} button="Take it up" tone="secondary" className="w-full space-y-2 sm:w-72">
              <Field label="A line back to them, if you like"><input name="note" maxLength={300} placeholder={facts ? "For example: FC-00012, out tomorrow" : "For example: reported, do not reply"} className={cx(input, "w-full")} /></Field>
            </ActForm>
          </li>
        ))}
      </ul>
    </Card>
  );
}
