import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { Badge, Card, PageHead, btn, cx, primary } from "./ui";

export default function News() {
  const { posts } = useView("admin.news");
  return (
    <div className="pb-8">
      <AdminTitle title="News" />
      <PageHead
        title="News"
        sub="Write and publish news posts. Press a post to change it. Changes appear on the website within a minute."
        actions={<Link href="/admin/news/new" className={cx(btn, primary)}>New post</Link>}
      />
      <Card title={`Posts (${posts.length})`}>
        {posts.length ? (
          <ul className="divide-y divide-line">
            {posts.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/news/${p.id}`} className="flex items-center gap-4 py-3 -mx-2 px-2 rounded-lg hover:bg-teal-50/40">
                  <span className="text-sm text-muted w-24">{p.date}</span>
                  <span className="flex-1 font-semibold text-ink">{p.title.en || p.title.te}{p.title.en && p.title.te && <span className="block text-[13px] font-normal text-muted">{p.title.te}</span>}</span>
                  <Badge value={p.status === "published" ? "verified" : "pending"} label={p.status === "published" ? "On the website" : "Draft"} />
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">No news yet. Press New post to write the first one.</p>}
      </Card>
    </div>
  );
}
