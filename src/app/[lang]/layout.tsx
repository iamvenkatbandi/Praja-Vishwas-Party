import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { fontVars } from "@/lib/fonts";
import { isLocale, locales, type Locale } from "@/lib/locales";
import { getDict } from "@/lib/dict";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import { getSettings } from "@/lib/content";

// Site text edited in the control room shows within a minute (or at once after saving).
export const revalidate = 60;

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDict(lang);
  return {
    title: { default: t.meta.title, template: `%s | ${t.meta.siteName}` },
    description: t.meta.description,
    metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
    alternates: { languages: { te: "/te", en: "/en" } },
    openGraph: { title: t.meta.title, description: t.meta.description, images: ["/brand/flag-large.webp"], type: "website" },
  };
}

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDict(lang as Locale);
  const settings = await getSettings();
  return (
    <html lang={lang} className={fontVars}>
      <body className="min-h-screen flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 bg-white px-4 py-2 rounded-lg shadow">
          Skip to content
        </a>
        <Header lang={lang as Locale} t={t} notice={(lang === "te" ? settings.noticeTe : settings.noticeEn) || undefined} />
        <main id="main" className="flex-1">{children}</main>
        <Footer lang={lang as Locale} t={t} />
      </body>
    </html>
  );
}
