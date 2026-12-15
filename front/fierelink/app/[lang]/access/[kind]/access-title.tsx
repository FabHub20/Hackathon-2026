import { FairDates } from "@/components/fair-card";
import { PageTitle } from "@/components/page-title";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

/** Page title of a personal file, with the fair it belongs to. */
export function AccessTitle({
  title,
  fair,
  locale,
  dict,
}: {
  title: string;
  fair: Schemas["PublicFairRef"];
  locale: Locale;
  dict: Dictionary;
}) {
  return (
    <PageTitle
      intro={
        <>
          {localized(fair.name, locale)}
          {" · "}
          <FairDates
            start={fair.start_date}
            end={fair.end_date}
            locale={locale}
            template={dict.common.dateRange}
          />
        </>
      }
    >
      {title}
    </PageTitle>
  );
}
