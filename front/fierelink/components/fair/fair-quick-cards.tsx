import { FairDates } from "@/components/fair-card";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatMoney } from "@/lib/i18n/format";

type Fair = Schemas["PublicFairDetail"];

/** Floating 4-card « En bref » strip overlapping the bottom of the hero image. */
export function FairQuickCards({
  fair,
  locale,
  dict,
}: {
  fair: Fair;
  locale: Locale;
  dict: Dictionary;
}) {
  const primarySite = fair.sites[0];
  const parkingTotal = fair.zones.reduce((sum, z) => sum + (z.parking_spots ?? 0), 0);
  const numericFee = fair.entry_fee !== null ? Number(fair.entry_fee) : 0;
  const entryTitle =
    fair.entry_fee !== null && numericFee > 0
      ? fill(dict.fair.entryFee, { amount: formatMoney(fair.entry_fee, locale) })
      : dict.fair.quickFreeEntry;
  const parkingSubtitle =
    parkingTotal > 0
      ? fill(dict.fair.practicalParkingTotal, { count: parkingTotal })
      : dict.fair.quickFreeParking;

  return (
    <section
      aria-label={dict.fair.quickBriefLabel}
      className="relative z-10 -mt-9 grid grid-cols-1 gap-[14px] sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* Card 1: Dates */}
      <div
        className="rise flex items-center gap-[14px] rounded-[18px] bg-bg-main px-5 py-[18px] shadow-[0_8px_24px_rgba(60,30,10,0.1)]"
        style={{ animationDelay: "0.3s" }}
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-violet-soft text-primary">
          <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
        </span>
        <div>
          <strong className="block text-text-dark">
            <FairDates
              start={fair.start_date}
              end={fair.end_date}
              locale={locale}
              template={dict.common.dateRange}
            />
          </strong>
          <span className="text-[16px] text-text-body">{dict.fair.quickHoursDefault}</span>
        </div>
      </div>

      {/* Card 2: Location */}
      <div
        className="rise flex items-center gap-[14px] rounded-[18px] bg-bg-main px-5 py-[18px] shadow-[0_8px_24px_rgba(60,30,10,0.1)]"
        style={{ animationDelay: "0.35s" }}
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-terra-soft text-terra-dark">
          <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
        </span>
        <div>
          <strong className="block text-text-dark">
            {primarySite?.name ?? fair.organization_name}
          </strong>
          <span className="text-[16px] text-text-body">
            {primarySite?.address ??
              (fair.sites.length > 1
                ? fair.sites
                    .slice(1)
                    .map((s) => s.name)
                    .join(" · ")
                : fair.organization_name)}
          </span>
        </div>
      </div>

      {/* Card 3: Accessibility */}
      <div
        className="rise flex items-center gap-[14px] rounded-[18px] bg-bg-main px-5 py-[18px] shadow-[0_8px_24px_rgba(60,30,10,0.1)]"
        style={{ animationDelay: "0.4s" }}
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-maquis-soft text-maquis">
          <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="4.5" r="2" />
            <path d="M12 7v6h5l2 6M12 10H8M9 13a5 5 0 1 0 6 6" />
          </svg>
        </span>
        <div>
          <strong className="block text-text-dark">{dict.fair.quickAccessibleTitle}</strong>
          <span className="text-[16px] text-text-body">{dict.fair.quickAccessibleDesc}</span>
        </div>
      </div>

      {/* Card 4: Entry & Parking */}
      <div
        className="rise flex items-center gap-[14px] rounded-[18px] bg-bg-main px-5 py-[18px] shadow-[0_8px_24px_rgba(60,30,10,0.1)]"
        style={{ animationDelay: "0.45s" }}
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-secondary-light text-[#6B4A12]">
          <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 12h18M12 3v18" />
            <circle cx="12" cy="12" r="9" />
          </svg>
        </span>
        <div>
          <strong className="block text-text-dark">{entryTitle}</strong>
          <span className="text-[16px] text-text-body">{parkingSubtitle}</span>
        </div>
      </div>
    </section>
  );
}
