import "server-only";

import type { Locale } from "@/lib/i18n/config";
import { expectData } from "@/lib/session";

import { allPages } from "./pages";

type Page = { limit: number; offset: number };

/** Every item of an organizer list, page by page; login or not-found pages on access errors. */
export function listAll<T>(
  locale: Locale,
  page: (query: Page) => Promise<{ data?: T[]; response: Response }>,
): Promise<T[]> {
  return allPages(async (limit, offset) => expectData(await page({ limit, offset }), locale));
}
