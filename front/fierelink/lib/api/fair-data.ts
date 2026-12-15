import "server-only";

import type { Locale } from "@/lib/i18n/config";
import { localized } from "@/lib/i18n/format";
import { expectData } from "@/lib/session";

import { api } from "./client";
import { allPages } from "./pages";

type Headers = { Authorization: string };

/** Every zone of a fair as select options, labelled "Zone (Site)". */
export async function zoneOptions(fairId: string, headers: Headers, locale: Locale) {
  const sites = await allPages(async (limit, offset) =>
    expectData(
      await api.GET("/api/v1/fairs/{parent_id}/sites", {
        headers,
        params: { path: { parent_id: fairId }, query: { limit, offset } },
      }),
      locale,
    ),
  );
  const zonesBySite = await Promise.all(
    sites.map(async (site) => ({
      site,
      zones: await allPages(async (limit, offset) =>
        expectData(
          await api.GET("/api/v1/sites/{parent_id}/zones", {
            headers,
            params: { path: { parent_id: site.id }, query: { limit, offset } },
          }),
          locale,
        ),
      ),
    })),
  );
  return zonesBySite.flatMap(({ site, zones }) =>
    zones.map((zone) => ({ value: zone.id, label: `${localized(zone.name, locale)} (${site.name})` })),
  );
}
