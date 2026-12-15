import { ImageResponse } from "next/og";

import { getPublicFair } from "@/lib/api/public";
import { toLocale } from "@/lib/i18n/config";
import { dictionaryFor } from "@/lib/i18n/dictionaries";
import { fill, formatDate, localized } from "@/lib/i18n/format";

const size = { width: 1200, height: 630 };

type Params = { lang: string; slug: string };

// Runs without a request, like generateStaticParams: the API cannot be called here.
export function generateImageMetadata({ params }: { params: Params }) {
  return [{ id: "poster", size, contentType: "image/png", alt: dictionaryFor(toLocale(params.lang)).share.ogAlt }];
}

/** Preview shown when the fair page is shared: name, dates and organizer in the site colours. */
export default async function FairShareImage({ params }: { params: Promise<Params> }) {
  const { lang, slug } = await params;
  const locale = toLocale(lang);
  const dict = dictionaryFor(locale);
  const fair = await getPublicFair(slug);
  const dates = fill(dict.common.dateRange, {
    start: formatDate(fair.start_date, locale),
    end: formatDate(fair.end_date, locale),
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "#5A3378",
          color: "#FFFFFF",
        }}
      >
        <div style={{ display: "flex", fontSize: 36, fontWeight: 700, color: "#D5B57B" }}>{dict.meta.title}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.1 }}>
            {localized(fair.name, locale)}
          </div>
          <div style={{ display: "flex", fontSize: 38 }}>{dates}</div>
        </div>
        <div style={{ display: "flex", fontSize: 32, borderTop: "6px solid #D5B57B", paddingTop: 24 }}>
          {fill(dict.home.organizedBy, { name: fair.organization_name })}
        </div>
      </div>
    ),
    size,
  );
}
