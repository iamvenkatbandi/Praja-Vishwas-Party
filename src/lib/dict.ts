import "server-only";
import en from "@/content/en";
import te from "@/content/te";
import type { Locale } from "./locales";

const dictionaries = { en, te };

export function getDict(locale: Locale) {
  return dictionaries[locale];
}
