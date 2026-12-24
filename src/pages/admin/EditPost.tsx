import { useState, type FormEvent } from "react";
import { useParams, useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { deletePost, savePost } from "@/actions";
import { Card, PageHead, btn, cx, input, primary, secondary } from "./ui";

/** Today in India, as YYYY-MM-DD. */
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

export default function EditPost() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { post: p } = useView("admin.post", { id });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const live = p?.status === "published";

  // Submitted by hand, not with <form action>, so the text stays in the boxes when it could not be saved.
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    setBusy(true);
    setError("");
    try {
      const r = await savePost(fd);
      if (r && !r.ok) setError(r.error);
    } catch {
      setError("It could not be saved. Your text is still here: check the internet connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, name: "title" | "tag" | "excerpt" | "body", rows?: number, placeholder?: string) => (
    <div className="grid md:grid-cols-2 gap-3">
      {(["te", "en"] as const).map((l) => {
        const n = `${name}${l === "te" ? "Te" : "En"}`;
        const v = p?.[name][l] ?? "";
        return (
          <label key={l} className="block text-sm font-semibold">
            {label} ({l === "te" ? "Telugu" : "English"})
            {rows ? <textarea name={n} rows={rows} defaultValue={v} className={`${input} w-full mt-1 font-normal leading-relaxed`} /> : <input name={n} defaultValue={v} placeholder={placeholder} className={`${input} w-full mt-1 font-normal`} />}
          </label>
        );
      })}
    </div>
  );

  return (
    <div className="pb-8">
      <AdminTitle title={p ? "Edit post" : "New post"} />
      <PageHead
        title={p ? "Edit post" : "New post"}
        sub="Write in Telugu, English or both. If you leave one language empty, the website shows the other in its place."
        actions={<Link href="/admin/content" className="text-teal-700 font-semibold">← News and content</Link>}
      />
      {sp.get("saved") && !error && (
        <p role="status" className="mb-4 rounded-md bg-teal-50 text-teal-800 px-4 py-3 text-sm font-semibold">
          {live ? "Saved. It is on the website; changes show within a minute." : "Saved as a draft. Only the team sees it until you press Publish on website."}
        </p>
      )}
      <Card>
        <form key={p?.updatedAt || "new"} onSubmit={submit} className="space-y-4">
          {p && <input type="hidden" name="id" value={p.id} />}
          {field("Headline", "title")}
          {field("Label", "tag", undefined, "e.g. Announcement")}
          {field("Summary", "excerpt", 2)}
          {field("Full text, with a blank line between paragraphs", "body", 12)}
          <label className="block text-sm font-semibold">Date<input type="date" name="date" defaultValue={p?.date || today()} className={`${input} block mt-1 font-normal`} /></label>
          {error && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">{error}</p>}
          {/* The first button is the one the Enter key presses, so it never changes what the public sees by surprise. */}
          <div className="flex flex-wrap items-center gap-3">
            {live ? (
              <>
                <button name="status" value="published" disabled={busy} className={cx(btn, primary)}>{busy ? "Saving…" : "Save changes"}</button>
                <button name="status" value="draft" disabled={busy} className={cx(btn, secondary)}>Take off the website</button>
                <a href={`/te/news/${p.slug}`} target="_blank" rel="noreferrer" className="text-teal-700 font-semibold text-sm">View in Telugu ↗</a>
                <a href={`/en/news/${p.slug}`} target="_blank" rel="noreferrer" className="text-teal-700 font-semibold text-sm">View in English ↗</a>
              </>
            ) : (
              <>
                <button name="status" value="draft" disabled={busy} className={cx(btn, secondary)}>{busy ? "Saving…" : "Save draft"}</button>
                <button name="status" value="published" disabled={busy} className={cx(btn, primary)}>Publish on website</button>
              </>
            )}
          </div>
        </form>
        {p && (
          <form
            action={deletePost}
            onSubmit={(e) => {
              if (!window.confirm(`Delete "${p.title.en || p.title.te}"? It cannot be brought back.`)) e.preventDefault();
            }}
            className="mt-6 pt-6 border-t border-line"
          >
            <input type="hidden" name="id" value={p.id} />
            <button className={`${btn} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}>Delete post</button>
          </form>
        )}
      </Card>
    </div>
  );
}
