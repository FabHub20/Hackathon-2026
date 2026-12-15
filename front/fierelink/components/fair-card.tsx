import Link from "next/link";

import { StatusBadge } from "@/components/dashboard/shell";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatDate, localized } from "@/lib/i18n/format";

const FALLBACK_PHOTOS = [
  "/images/fairs/vezzani-fete.jpg",
  "/images/fairs/aregno.jpg",
  "/images/fairs/francardo.jpg",
] as const;

export function FairDates({
  start,
  end,
  locale,
  template,
}: {
  start: string;
  end: string;
  locale: Locale;
  template: string;
}) {
  return <>{fill(template, { start: formatDate(start, locale), end: formatDate(end, locale) })}</>;
}

/** Photographic Corsican village fair card harmonized with the FiereLink mockup. */
export function FairCard({
  fair,
  locale,
  dict,
  index = 0,
}: {
  fair: Schemas["PublicFairSummary"];
  locale: Locale;
  dict: Dictionary;
  index?: number;
}) {
  const name = localized(fair.name, locale);
  const editionLabel = fair.edition
    ? fill(dict.home.edition, { edition: fair.edition })
    : undefined;
  const coverUrl = fair.has_cover_image
    ? `/api/fairs/${fair.slug}/cover`
    : FALLBACK_PHOTOS[index % FALLBACK_PHOTOS.length];

  return (
    <article className="lift flex h-full flex-col overflow-hidden rounded-[22px] bg-bg-main shadow-[0_8px_24px_rgba(60,30,10,0.09)]">
      <div className="tile relative h-52 w-full bg-primary">
        <div
          role="img"
          aria-label={name}
          className="tile-media absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url("${coverUrl}")` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(40,18,58,0.18) 0%, rgba(40,18,58,0.72) 100%)",
          }}
        />
        <div className="absolute left-4 right-4 top-4 flex flex-wrap items-center justify-between gap-2">
          <StatusBadge tone={fair.status === "live" ? "success" : "primary"}>
            {dict.enums.fairStatus[fair.status]}
          </StatusBadge>
          {editionLabel && (
            <span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-text-dark">
              {editionLabel}
            </span>
          )}
        </div>
        <h2 className="disp absolute bottom-4 left-4 right-4 m-0 text-[28px] font-extrabold leading-[1.05] text-white">
          <Link
            href={`/${locale}/fairs/${fair.slug}`}
            className="text-white no-underline hover:text-secondary"
          >
            {name}
          </Link>
        </h2>
      </div>

      <div className="flex flex-1 flex-col justify-between p-6">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 text-[16px] font-bold text-text-dark">
            <span className="inline-flex items-center gap-1.5 rounded-[12px] bg-violet-soft px-3 py-1.5 text-primary">
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M3 10h18M8 3v4M16 3v4" />
              </svg>
              <FairDates
                start={fair.start_date}
                end={fair.end_date}
                locale={locale}
                template={dict.common.dateRange}
              />
            </span>
            {fair.sites.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-[12px] bg-terra-soft px-3 py-1.5 text-terra-dark">
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
                  <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
                <span>{fair.sites.map((site) => site.name).join(" · ")}</span>
              </span>
            )}
          </div>

          <p className="m-0 text-[16px] text-text-body">
            {fill(dict.home.organizedBy, { name: fair.organization_name })}
          </p>
        </div>

        <div className="mt-5 pt-2">
          <Link
            href={`/${locale}/fairs/${fair.slug}`}
            className="btn-or inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-secondary px-6 font-bold text-text-dark no-underline hover:text-text-dark sm:w-auto"
          >
            <span>{dict.home.learnMore}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
