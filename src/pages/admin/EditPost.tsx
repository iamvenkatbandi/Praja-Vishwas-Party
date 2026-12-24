import { useRef, useState, type FormEvent } from "react";
import { useParams, useSearchParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { deletePost, savePost } from "@/actions";
import RichText from "@/components/RichText";
import { paragraphs } from "@/lib/paragraphs";
import BodyEditor from "./BodyEditor";
import { Card, PageHead, btn, cx, input, primary, secondary } from "./ui";

/** Today in India, as YYYY-MM-DD. */
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

export default function EditPost() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { post: p } = useView("admin.post", { id });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const [preview, setPreview] = useState<Record<"te" | "en", { title: string; body: string }> | null>(null);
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

  /** Shows what is in the boxes now, saved or not, the way the website will show it. */
  const showPreview = () => {
    if (!form.current) return;
    const fd = new FormData(form.current);
    const v = (n: string) => String(fd.get(n) || "").trim();
    const one = (a: string, b: string) => ({ title: v(`title${a}`) || v(`title${b}`), body: v(`body${a}`) || v(`body${b}`) });
    setPreview({ te: one("Te", "En"), en: one("En", "Te") });
  };

  const field = (label: string, name: "title" | "tag" | "excerpt", rows?: number, placeholder?: string) => (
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
        actions={<Link href="/admin/news" className="text-teal-700 font-semibold">← News</Link>}
      />
      {sp.get("saved") && !error && (
        <p role="status" className="mb-4 rounded-md bg-teal-50 text-teal-800 px-4 py-3 text-sm font-semibold">
          {live ? "Saved. It is on the website; changes show within a minute." : "Saved as a draft. Only the team sees it until you press Publish on website."}
        </p>
      )}
      <Card>
        <form ref={form} key={p?.updatedAt || "new"} onSubmit={submit} className="space-y-4">
          {p && <input type="hidden" name="id" value={p.id} />}
          {field("Headline", "title")}
          {field("Label", "tag", undefined, "e.g. Announcement")}
          {field("Summary", "excerpt", 2)}
          <div className="grid md:grid-cols-2 gap-3">
            <BodyEditor name="bodyTe" label="Full text (Telugu)" defaultValue={p?.body.te ?? ""} />
            <BodyEditor name="bodyEn" label="Full text (English)" defaultValue={p?.body.en ?? ""} />
          </div>
          <p className="text-[13px] text-muted">Leave a blank line between paragraphs. Press Preview to see how headings, bold, lists and links will look.</p>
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
            <button type="button" onClick={showPreview} className={cx(btn, secondary)}>{preview ? "Refresh preview" : "Preview"}</button>
          </div>
        </form>
        {preview && (
          <section aria-label="Preview" className="mt-6 border-t border-line pt-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold">Preview</h2>
              <button type="button" onClick={() => setPreview(null)} className="text-sm font-semibold text-teal-700">Close preview</button>
            </div>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {(["te", "en"] as const).map((l) => (
                <article key={l} className="min-w-0 rounded-lg border border-line bg-paper p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{l === "te" ? "Telugu page" : "English page"}</p>
                  <h1 className="font-display mt-2 text-3xl font-semibold">{preview[l].title}</h1>
                  <div className="mt-4 space-y-4 leading-relaxed"><RichText paragraphs={paragraphs(preview[l].body)} /></div>
                </article>
              ))}
            </div>
          </section>
        )}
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
