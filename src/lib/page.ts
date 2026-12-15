import "server-only";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./locales";
import { getDict } from "./dict";

export async function pageSetup(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return { lang: lang as Locale, t: getDict(lang as Locale) };
}
