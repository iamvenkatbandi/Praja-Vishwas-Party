import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import en from "@/content/en";
import { setMessageStatus } from "@/actions";
import { Badge, PageHead, btn, fmtDate } from "./ui";

export default function Messages() {
  const { msgs } = useView("admin.messages");
  return (
    <div className="pb-16">
      <AdminTitle title="Messages" />
      <PageHead title="Messages" sub="From the website contact form. Data requests must be answered within 30 days." />
      <div className="px-6 lg:px-10 space-y-3">
        {msgs.length === 0 && <p className="rounded-2xl bg-white ring-1 ring-line p-10 text-center text-muted">No messages yet.</p>}
        {msgs.map((m) => (
          <article key={m.id} className={`rounded-2xl bg-white ring-1 p-5 ${m.topic === "data" ? "ring-gold-500" : "ring-line"}`}>
            <div className="flex flex-wrap justify-between gap-2">
              <p className="font-semibold">{m.name} <span className="text-muted font-normal text-sm">· {en.contact.topics[m.topic as keyof typeof en.contact.topics]} · {fmtDate(m.createdAt)}</span></p>
              <Badge value={m.status} />
            </div>
            <p className="mt-1 text-sm text-muted">{[m.mobile, m.email].filter(Boolean).join(" · ")}</p>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{m.body}</p>
            <form action={setMessageStatus} className="mt-4 flex gap-2">
              <input type="hidden" name="id" value={m.id} />
              <button name="status" value="replied" className={`${btn} bg-teal-50`}>Mark replied</button>
              <button name="status" value="closed" className={`${btn} bg-gray-100`}>Close</button>
            </form>
          </article>
        ))}
      </div>
    </div>
  );
}
