export const locales = ["fr", "co", "it", "en"] as const;

export type Locale = (typeof locales)[number];

/** Languages accepted by the FastAPI backend schema (emails & stored preferences). */
export const apiLocales = ["fr", "it", "co"] as const;

export type ApiLocale = (typeof apiLocales)[number];

export const defaultLocale: Locale = "fr";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

// Each language is named in itself in the language switcher.
export const localeNames: Record<Locale, string> = {
  fr: "Français",
  co: "Corsu",
  it: "Italiano",
  en: "English",
};

// Corsican has little Intl data: dates and amounts follow French conventions.
export const intlLocales: Record<Locale, string> = {
  fr: "fr-FR",
  co: "fr-FR",
  it: "it-IT",
  en: "en-GB",
};

/** The given language if supported, else French: for values received from forms or URLs. */
export function toLocale(value: string): Locale {
  return isLocale(value) ? value : defaultLocale;
}

/** Narrow a UI locale to one supported by the backend API schema (English falls back to French). */
export function toApiLocale(value: string): ApiLocale {
  return (apiLocales as readonly string[]).includes(value) ? (value as ApiLocale) : "fr";
}
