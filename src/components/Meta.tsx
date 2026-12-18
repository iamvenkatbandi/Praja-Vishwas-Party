import { usePage } from "@/lib/page";

/** Page title and description for the public site (React puts these in <head>). */
export function SiteMeta({ title, description }: { title?: string; description?: string }) {
  const { t } = usePage();
  return (
    <>
      <title>{title ? `${title} | ${t.meta.siteName}` : t.meta.title}</title>
      <meta name="description" content={description || t.meta.description} />
      <meta property="og:title" content={title || t.meta.title} />
      <meta property="og:description" content={description || t.meta.description} />
    </>
  );
}

export function AdminTitle({ title }: { title: string }) {
  return <title>{`${title} | PVP Control room`}</title>;
}
