export const locales = ["te", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "te";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

export const localeNames: Record<Locale, string> = {
  te: "తెలుగు",
  en: "English",
};
