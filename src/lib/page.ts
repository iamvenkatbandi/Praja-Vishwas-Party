import { useParams } from "react-router";
import { isLocale, type Locale } from "./locales";
import { getDict } from "./dict";

/** Language and text for the current public page (the site layout has already checked the language). */
export function usePage() {
  const { lang } = useParams();
  const l: Locale = lang && isLocale(lang) ? lang : "te";
  return { lang: l, t: getDict(l) };
}
