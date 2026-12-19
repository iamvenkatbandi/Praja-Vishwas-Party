import { useEffect } from "react";
import { Outlet, useParams } from "react-router";
import { isLocale, type Locale } from "@/lib/locales";
import { getDict } from "@/lib/dict";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import Boundary from "@/components/Boundary";
import LangRedirect from "@/components/LangRedirect";
import { useSiteLayout } from "@/lib/site-layout";
import NotFound from "./NotFound";

export default function SiteLayout() {
  const { lang } = useParams();
  const ok = !!lang && isLocale(lang);
  // Notice bar text and open forms set in the control room; the built-in text shows until it loads.
  const settings = useSiteLayout(ok);
  useEffect(() => {
    if (ok) document.documentElement.lang = lang;
  }, [ok, lang]);
  if (!ok) return <LangRedirect />;
  const l = lang as Locale;
  const t = getDict(l);
  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 bg-white px-4 py-2 rounded-lg shadow">
        Skip to content
      </a>
      <link rel="alternate" hrefLang="te" href="/te" />
      <link rel="alternate" hrefLang="en" href="/en" />
      <Header lang={l} t={t} notice={(l === "te" ? settings.noticeTe : settings.noticeEn) || undefined} coreTeamOpen={settings.openRoles.length > 0} />
      <main id="main" className="flex-1">
        <Boundary notFound={<NotFound />}>
          <Outlet />
        </Boundary>
      </main>
      <Footer lang={l} t={t} foundingOpen={settings.foundingOpen} coreTeamOpen={settings.openRoles.length > 0} />
    </div>
  );
}
