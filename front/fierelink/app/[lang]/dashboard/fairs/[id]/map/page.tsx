import type { Metadata } from "next";
import { MetricPage } from "@/components/metric/page";
import { Suspense } from "react";

import { DashboardSection, EmptyState } from "@/components/dashboard/shell";
import { MapEditor, type StandOccupancy } from "@/components/map/map-editor";
import { ButtonLink } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { expectData, requireUser } from "@/lib/session";

import {
  createStand,
  createZone,
  deleteStand,
  deleteZone,
  updateStand,
  updateZone,
} from "./actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/map">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).dashboard.mapEditorTitle };
}

async function FairMapEditorContent({ params, searchParams }: Props) {
  const [{ id }, query, locale, dict] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getDictionary(),
  ]);
  const t = dict.dashboard;
  const { headers } = await requireUser(locale);
  if (typeof query.atelier === "string") {
    return <MetricPage siteId={query.atelier} fairId={id} locale={locale} headers={headers} />;
  }
  const [sites, registrations, exhibitors] = await Promise.all([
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
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/exhibitors", { headers, params: { query: { limit, offset } } }),
        locale,
      ),
    ),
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
  const stands = standsByZone.flat();

  const companies = new Map(exhibitors.map((e) => [e.id, e.company_name]));
  const occupancy: Record<string, StandOccupancy> = {};
  for (const reg of registrations) {
    if (reg.stand_id && reg.status !== "rejected" && reg.status !== "cancelled") {
      occupancy[reg.stand_id] = {
        company: companies.get(reg.exhibitor_id) ?? "",
        status: reg.stand_status,
      };
    }
  }

  return (
    <DashboardSection id="map-editor" title={t.mapEditorTitle} intro={t.mapEditorIntro}>
      {sites.length === 0 ? (
        <EmptyState
          message={t.mapNoSites}
          action={
            <ButtonLink href={`/${locale}/dashboard/fairs/${id}/settings`}>
              {t.goToSettings}
            </ButtonLink>
          }
        />
      ) : (
        <MapEditor
          sites={sites}
          zones={zones}
          stands={stands}
          occupancy={occupancy}
          initialSiteId={typeof query.site === "string" ? query.site : undefined}
          locale={locale}
          dict={dict}
          onCreateZone={createZone}
          onUpdateZone={updateZone}
          onDeleteZone={deleteZone}
          onCreateStand={createStand}
          onUpdateStand={updateStand}
          onDeleteStand={deleteStand}
        />
      )}
    </DashboardSection>
  );
}

export default async function FairMapPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <FairMapEditorContent {...props} />
    </Suspense>
  );
}
