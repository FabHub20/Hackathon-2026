import { notFound } from "next/navigation";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import type { Locale } from "@/lib/i18n/config";
import { localized } from "@/lib/i18n/format";
import { expectData } from "@/lib/session";
import { ButtonLink } from "@/components/ui/button";
import { messages } from "./messages";
import { Studio } from "./studio";

export async function MetricPage({
  siteId,
  fairId,
  headers,
  locale,
}: {
  siteId: string;
  fairId: string;
  headers: { Authorization: string };
  locale: Locale;
}) {
  const site = expectData(
    await api.GET("/api/v1/sites/{item_id}", { headers, params: { path: { item_id: siteId } } }),
    locale,
  );
  if (site.fair_id !== fairId) notFound();
  const link = `/${locale}/dashboard/fairs/${fairId}/map?site=${siteId}`;
  const t = messages(locale);
  const result = await api.GET("/api/v1/sites/{site_id}/metric-plan", {
    headers,
    params: { path: { site_id: siteId } },
  });
  if (!result.data)
    return (
      <section>
        <p role="alert">{result.response.status === 422 ? t.noOrigin : t.unavailable}</p>
        <ButtonLink href={link}>{t.back}</ButtonLink>
      </section>
    );
  const zones = await allPages(async (limit, offset) =>
    expectData(
      await api.GET("/api/v1/sites/{parent_id}/zones", {
        headers,
        params: { path: { parent_id: siteId }, query: { limit, offset } },
      }),
      locale,
    ),
  );
  const stands = (
    await Promise.all(
      zones.map((z) =>
        allPages(async (limit, offset) =>
          expectData(
            await api.GET("/api/v1/zones/{parent_id}/stands", {
              headers,
              params: { path: { parent_id: z.id }, query: { limit, offset } },
            }),
            locale,
          ),
        ),
      ),
    )
  ).flat();
  const references = [
    ...zones.map((z) => ({ id: z.id, name: localized(z.name, locale), geometry: z.map_geometry })),
    ...stands.map((s) => ({ id: s.id, name: s.number, width: Number(s.length_m), geometry: s.map_geometry })),
  ];
  return (
    <Studio
      key={siteId}
      initial={result.data as import("./geometry").Snapshot}
      site={site}
      locale={locale}
      back={link}
      references={references}
    />
  );
}
