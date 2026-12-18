import { useParams, useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { deletePost, savePost } from "@/actions";
import { Card, PageHead, btn, input } from "./ui";

export default function EditPost() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { post: p } = useView("admin.post", { id });
  const field = (label: string, name: string, rows?: number) => (
    <div className="grid md:grid-cols-2 gap-3">
      {(["te", "en"] as const).map((l) => {
        const v = p ? (p as unknown as Record<string, Record<string, string>>)[name][l] : "";
        const n = `${name}${l === "te" ? "Te" : "En"}`;
        return (
          <label key={l} className="block text-sm font-semibold">
            {label} ({l === "te" ? "Telugu" : "English"})
            {rows ? <textarea name={n} rows={rows} defaultValue={v} className={`${input} w-full mt-1 font-normal leading-relaxed`} /> : <input name={n} defaultValue={v} className={`${input} w-full mt-1 font-normal`} />}
          </label>
        );
      })}
    </div>
  );
  return (
    <div className="pb-16">
      <AdminTitle title={p ? "Edit post" : "New post"} />
      <PageHead title={p ? "Edit post" : "New post"} sub={p ? `/news/${p.slug}` : "Write in one language; the other is copied until you translate it."} actions={<Link href="/admin/content" className="text-teal-700 font-semibold">← News and content</Link>} />
      {sp.get("saved") && <p className="mx-6 lg:mx-10 mb-4 rounded-xl bg-teal-50 text-teal-800 px-4 py-3 text-sm font-semibold">Saved.{p?.status === "published" ? " It is live on the website." : " It is a draft, so only the team sees it."}</p>}
      <div className="px-6 lg:px-10">
        <Card>
          <form key={p?.updatedAt || "new"} action={savePost} className="space-y-4">
            {p && <input type="hidden" name="id" value={p.id} />}
            {field("Headline", "title")}
            {field("Label", "tag")}
            {field("Summary", "excerpt", 2)}
            {field("Full text (blank line between paragraphs)", "body", 12)}
            <div className="flex flex-wrap items-end gap-3">
              <label className="block text-sm font-semibold">Date<input type="date" name="date" defaultValue={p?.date} className={`${input} block mt-1 font-normal`} /></label>
              <select name="status" defaultValue={p?.status || "draft"} className={input}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
              <button className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}>Save</button>
              {p?.status === "published" && <a href={`/en/news/${p.slug}`} target="_blank" className="text-teal-700 font-semibold text-sm">View on website ↗</a>}
            </div>
          </form>
          {p && (
            <form action={deletePost} className="mt-6 pt-6 border-t border-line">
              <input type="hidden" name="id" value={p.id} />
              <button className={`${btn} bg-red-50 text-red-700 hover:bg-red-100`}>Delete post</button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
