import { Navigate, useLocation } from "react-router";
import { defaultLocale, isLocale } from "@/lib/locales";

/** "/" and paths without a language go to the visitor's language (cookie), Telugu by default. */
export default function LangRedirect() {
  const { pathname, search, hash } = useLocation();
  const cookie = document.cookie.match(/(?:^|; )lang=(te|en)/)?.[1];
  const lang = cookie && isLocale(cookie) ? cookie : defaultLocale;
  return <Navigate replace to={`/${lang}${pathname === "/" ? "" : pathname}${search}${hash}`} />;
}
