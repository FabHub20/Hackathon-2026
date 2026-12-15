import { type NextRequest, NextResponse } from "next/server";

import { type Locale, defaultLocale, isLocale, locales } from "@/lib/i18n/config";

/** First supported language of the browser, by order of preference. */
function preferredLocale(acceptLanguage: string | null): Locale {
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, quality] = part.trim().split(";q=");
      return { language: tag.split("-")[0].toLowerCase(), quality: quality ? Number(quality) : 1 };
    })
    .sort((a, b) => b.quality - a.quality);
  return ranked.map(({ language }) => language).find(isLocale) ?? defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasLocale) return;
  // The browser keeps the #token fragment of personal links across this redirect.
  request.nextUrl.pathname = `/${preferredLocale(request.headers.get("accept-language"))}${pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // Pages only: not files, Next.js internals, the service worker or the file proxy routes.
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
