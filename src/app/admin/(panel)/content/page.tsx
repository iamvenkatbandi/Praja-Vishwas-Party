import Link from "next/link";
import { redirect } from "next/navigation";
import { read } from "@/lib/db";
import { requireAdmin, can } from "@/lib/auth";
import en from "@/content/en";
import te from "@/content/te";
import { saveSettings } from "../../content-actions";
import { Badge, Card, PageHead, btn, input } from "../../ui";

export const metadata = { title: "News and content" };

export default async function Content({ searchParams }: PageProps<"/admin/content">) {
  const u = await requireAdmin();
  if (!can.editContent(u)) redirect("/admin");
  const sp = await searchParams;
  const { posts, settings } = await read((db) => ({ posts: [...db.posts].sort((a, b) => b.date.localeCompare(a.date)), settings: db.settings || {} }));
  return (
    <div className="pb-16">
      <PageHead
        title="News and content"
        sub="Write news posts and change key website text. Changes appear on the website within a minute."
        actions={<Link href="/admin/content/posts/new" className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}>New post</Link>}
      />
      {sp.saved && <p className="mx-6 lg:mx-10 mb-4 rounded-xl bg-teal-50 text-teal-800 px-4 py-3 text-sm font-semibold">Saved. The website updates within a minute.</p>}
      <div className="px-6 lg:px-10 grid xl:grid-cols-[1fr_460px] gap-6 items-start">
        <Card title={`News posts (${posts.length})`}>
          {posts.length ? (
            <ul className="divide-y divide-line">
              {posts.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/content/posts/${p.id}`} className="flex items-center gap-4 py-3 -mx-2 px-2 rounded-lg hover:bg-teal-50/40">
                    <span className="text-sm text-muted w-24">{p.date}</span>
                    <span className="flex-1 font-semibold text-ink">{p.title.en}<span className="block text-[13px] font-normal text-muted">{p.title.te}</span></span>
                    <Badge value={p.status === "published" ? "verified" : "pending"} label={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-muted">No posts written here yet. The two launch posts that came with the website still show until you add your own.</p>}
        </Card>
        <Card title="Website text">
          <form action={saveSettings} className="space-y-4">
            <p className="text-[13px] text-muted">Leave a box empty to use the original text, shown in grey.</p>
            <label className="block text-sm font-semibold">Top notice bar (Telugu)<input name="noticeTe" defaultValue={settings.noticeTe} placeholder={te.brand.notice} className={`${input} w-full mt-1 font-normal`} /></label>
            <label className="block text-sm font-semibold">Top notice bar (English)<input name="noticeEn" defaultValue={settings.noticeEn} placeholder={en.brand.notice} className={`${input} w-full mt-1 font-normal`} /></label>
            <label className="block text-sm font-semibold">Founder&apos;s message on the home page (Telugu)<textarea name="founderQuoteTe" rows={4} defaultValue={settings.founderQuoteTe} placeholder={te.home.founderQuote} className={`${input} w-full mt-1 font-normal`} /></label>
            <label className="block text-sm font-semibold">Founder&apos;s message on the home page (English)<textarea name="founderQuoteEn" rows={4} defaultValue={settings.founderQuoteEn} placeholder={en.home.founderQuote} className={`${input} w-full mt-1 font-normal`} /></label>
            <button className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}>Save website text</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
