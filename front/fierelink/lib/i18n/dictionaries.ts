import "server-only";

import { notFound } from "next/navigation";
import { lang } from "next/root-params";

import { type Locale, isLocale } from "./config";
import co from "./messages/co.json";
import en from "./messages/en.json";
import fr from "./messages/fr.json";
import it from "./messages/it.json";

export type Dictionary = typeof fr;

type Translation<T> = { [K in keyof T]?: T[K] extends string ? string : Translation<T[K]> };

// French is complete; the other languages fall back to it key by key.
const translations: Record<Locale, Translation<Dictionary>> = { fr, co, it, en };

function withFallback<T extends object>(base: T, override: Translation<T> | undefined): T {
  if (override === undefined) return base;
  return Object.fromEntries(
    Object.entries(base).map(([key, value]) => {
      const local = override[key as keyof T];
      if (typeof value === "string") return [key, typeof local === "string" ? local : value];
      return [key, withFallback(value as object, local as Translation<object> | undefined)];
    }),
  ) as T;
}

export async function getLocale(): Promise<Locale> {
  const value = await lang();
  if (!isLocale(value)) notFound();
  return value;
}

/** Texts of a given language, where the page's own language does not apply (e.g. share images). */
export function dictionaryFor(locale: Locale): Dictionary {
  return withFallback(fr, translations[locale]);
}

export async function getDictionary(): Promise<Dictionary> {
  return dictionaryFor(await getLocale());
}
