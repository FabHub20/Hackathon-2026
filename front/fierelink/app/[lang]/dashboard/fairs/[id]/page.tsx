import type { Metadata } from "next";
import { Suspense } from "react";

import { FairOverviewBoard } from "@/components/dashboard/fair-overview-board";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { getProgramEvents, getSchedule } from "@/lib/planning-data";
import { expectData, requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).dashboard.overviewTitle };
}

async function FairOverview({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const { user, headers } = await requireUser(locale);

  const [fair, sites, registrations, pricingResult, schedule, ordersResult, programEvents] =
    await Promise.all([
      expectData(
        await api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: id } } }),
        locale,
      ),
      allPages(async (limit, offset) =>
        expectData(
          await api.GET("/api/v1/fairs/{parent_id}/sites", {
            headers,
            params: { path: { parent_id: id }, query: { limit, offset } },
          }),
          locale,
        ),
      ),
      allPages(async (limit, offset) =>
        expectData(
          await api.GET("/api/v1/fairs/{parent_id}/registrations", {
            headers,
            params: { path: { parent_id: id }, query: { limit, offset } },
          }),
          locale,
        ),
      ),
      api.GET("/api/v1/fairs/{fair_id}/pricing", { headers, params: { path: { fair_id: id } } }),
      getSchedule(id, headers, locale),
      api.GET("/api/v1/fairs/{parent_id}/orders", {
        headers,
        params: { path: { parent_id: id }, query: { limit: 100, offset: 0 } },
      }),
      getProgramEvents(id, headers, locale),
    ]);

  const zonesBySite = await Promise.all(
    sites.map((site) =>
      allPages(async (limit, offset) =>
        expectData(
          await api.GET("/api/v1/sites/{parent_id}/zones", {
            headers,
            params: { path: { parent_id: site.id }, query: { limit, offset } },
          }),
          locale,
        ),
      ),
    ),
  );
  const zones = zonesBySite.flat();
  const standsByZone = await Promise.all(
    zones.map((zone) =>
      allPages(async (limit, offset) =>
        expectData(
          await api.GET("/api/v1/zones/{parent_id}/stands", {
            headers,
            params: { path: { parent_id: zone.id }, query: { limit, offset } },
          }),
          locale,
        ),
      ),
    ),
  );
  const standsCount = standsByZone.reduce((sum, list) => sum + list.length, 0);
  const pricing = pricingResult.response.ok ? pricingResult.data : undefined;
  const orders = ordersResult.response.ok ? (ordersResult.data ?? []) : [];
  const ordersToOrderCount = orders.filter((o) => o.status === "to_order").length;
  const firstName = user.full_name.trim().split(/\s+/)[0] || user.full_name;

  return (
    <FairOverviewBoard
      fair={fair}
      userFirstName={firstName}
      locale={locale}
      dict={dict}
      sites={sites}
      zonesCount={zones.length}
      standsCount={standsCount}
      registrations={registrations}
      pricing={pricing}
      shifts={schedule.shifts}
      ordersToOrderCount={ordersToOrderCount}
      programCount={programEvents.length}
    />
  );
}

export default async function FairOverviewPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <FairOverview {...props} />
    </Suspense>
  );
}
