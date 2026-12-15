"use client";

import Link from "next/link";

import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { intlLocales } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";

const FALLBACK_THUMBS = [
  "/images/fairs/vezzani-fete.jpg",
  "/images/fairs/aregno.jpg",
  "/images/fairs/francardo.jpg",
] as const;

function shortDateRange(startIso: string, endIso: string, locale: Locale): string {
  const start = new Date(`${startIso}T12:00:00Z`);
  const end = new Date(`${endIso}T12:00:00Z`);
  const intl = intlLocales[locale];
  const monthFmt = new Intl.DateTimeFormat(intl, { month: "long", timeZone: "UTC" });
  const dayFmt = new Intl.DateTimeFormat(intl, { day: "numeric", timeZone: "UTC" });
  const sameMonth =
    start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear();
  if (startIso === endIso) return `${dayFmt.format(start)} ${monthFmt.format(start)}`;
  if (sameMonth) {
    const joiner = locale === "en" ? "–" : locale === "it" ? " e " : " et ";
    return `${dayFmt.format(start)}${joiner}${dayFmt.format(end)} ${monthFmt.format(start)}`;
  }
  return `${dayFmt.format(start)} ${monthFmt.format(start)} – ${dayFmt.format(end)} ${monthFmt.format(end)}`;
}

function primaryPlaceLabel(fair: Schemas["PublicFairSummary"], locale: Locale): string {
  const site = fair.sites[0]?.name?.trim();
  if (site) return site.charAt(0).toUpperCase() + site.slice(1).toLowerCase();
  return localized(fair.name, locale);
}

/**
 * Native PWA mobile bottom sheet matching the FiereLink mobile home mockup:
 * centered grab handle, « N foires à venir » title, and horizontal photo card carousel.
 */
export function MobileHomeSheet({
  fairs,
  selectedSlug,
  locale,
  dict,
}: {
  fairs: Schemas["PublicFairSummary"][];
  selectedSlug: string;
  locale: Locale;
  dict: Dictionary;
}) {
  const heading =
    fairs.length === 1
      ? dict.home.upcomingCountOne
      : fill(dict.home.upcomingCount, { count: fairs.length });

  return (
    <div
      aria-live="polite"
      className="relative z-[430] -mt-6 shrink-0 rounded-t-[28px] bg-bg-main px-4 pb-3 pt-2.5 shadow-[0_-10px_30px_rgba(40,18,58,0.14)] md:hidden"
    >
      {/* Grab handle */}
      <div aria-hidden="true" className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-[#D9CEBE]" />

      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="disp m-0 text-[21px] font-extrabold text-text-dark">{heading}</h2>
      </div>

      {fairs.length === 0 ? (
        <p className="pb-2 text-sm font-semibold text-text-body">{dict.home.noSearchResults}</p>
      ) : (
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
          {fairs.map((fair, idx) => {
            const active = fair.slug === selectedSlug;
            const thumb = fair.has_cover_image
              ? `/api/fairs/${fair.slug}/cover`
              : FALLBACK_THUMBS[idx % FALLBACK_THUMBS.length];
            const place = primaryPlaceLabel(fair, locale);
            const fullName = localized(fair.name, locale);

            return (
              <Link
                key={fair.slug}
                href={`/${locale}/fairs/${fair.slug}`}
                className={`block w-[172px] shrink-0 snap-start overflow-hidden rounded-[18px] bg-bg-surface no-underline transition-transform active:scale-[0.98] ${
                  active
                    ? "ring-2 ring-primary shadow-[0_6px_16px_rgba(90,51,120,0.2)]"
                    : "border border-track"
                }`}
              >
                <div
                  role="img"
                  aria-label={fullName}
                  className="h-[92px] w-full bg-primary bg-cover bg-center"
                  style={{ backgroundImage: `url("${thumb}")` }}
                />
                <div className="p-2.5">
                  <p className="m-0 truncate text-[15px] font-extrabold text-text-dark">{place}</p>
                  <p className="mt-0.5 truncate text-[13px] font-bold text-primary">
                    {shortDateRange(fair.start_date, fair.end_date, locale)}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
