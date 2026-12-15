import { type Locale, defaultLocale, intlLocales } from "./config";

export type LocalizedText = { [locale: string]: string } | null | undefined;

/** Text in the visitor's language, else French, else the first translation available. */
export function localized(value: LocalizedText, locale: Locale): string {
  if (!value) return "";
  return value[locale] ?? value[defaultLocale] ?? Object.values(value)[0] ?? "";
}

/** Replace {name} placeholders. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

export function formatMoney(amount: string | number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocales[locale], { style: "currency", currency: "EUR" }).format(
    Number(amount),
  );
}

/** Decimals from the API arrive as strings such as "3.00". */
export function formatNumber(value: string | number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocales[locale]).format(Number(value));
}

// Dates without time are read as UTC so they never shift by a day.
export function formatDate(value: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocales[locale], {
    dateStyle: "full",
    timeZone: value.length === 10 ? "UTC" : "Europe/Paris",
  }).format(new Date(value));
}

export function formatShortDate(value: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocales[locale], {
    dateStyle: "medium",
    timeZone: value.length === 10 ? "UTC" : "Europe/Paris",
  }).format(new Date(value));
}

// Fairs take place in Corsica or Italy, both on Central European Time.
export function formatTime(value: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocales[locale], {
    timeStyle: "short",
    timeZone: "Europe/Paris",
  }).format(new Date(value));
}
