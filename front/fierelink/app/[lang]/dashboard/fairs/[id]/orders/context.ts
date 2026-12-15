import "server-only";

import type { OrderLabels } from "@/components/logistics/order-form";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import { orderStatuses, supplyCategories } from "@/lib/enums";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";
import { expectData } from "@/lib/session";

type Headers = { Authorization: string };

/** The fair, its zones, and the association's suppliers and members, to fill in an order. */
export async function loadOrderContext(fairId: string, locale: Locale, headers: Headers, dict: Dictionary) {
  const fair = expectData(
    await api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: fairId } } }),
    locale,
  );
  const organizationPath = { parent_id: fair.organization_id };
  const [sites, suppliers, members] = await Promise.all([
    listAll(locale, (query) =>
      api.GET("/api/v1/fairs/{parent_id}/sites", { headers, params: { path: { parent_id: fairId }, query } }),
    ),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/suppliers", { headers, params: { path: organizationPath, query } }),
    ),
    api
      .GET("/api/v1/organizations/{organization_id}/members", {
        headers,
        params: { path: { organization_id: fair.organization_id } },
      })
      .then((result) => expectData(result, locale)),
  ]);
  const zones = (
    await Promise.all(
      sites.map(async (site) =>
        (
          await listAll(locale, (query) =>
            api.GET("/api/v1/sites/{parent_id}/zones", { headers, params: { path: { parent_id: site.id }, query } }),
          )
        ).map((zone) => ({ zone, site })),
      ),
    )
  ).flat();
  return {
    fair,
    suppliers,
    members,
    zones,
    formOptions: {
      categories: supplyCategories.map((value) => ({ value, label: dict.enums.supplyCategory[value] })),
      statuses: orderStatuses.map((value) => ({ value, label: dict.enums.orderStatus[value] })),
      suppliers: suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name })),
      zones: zones.map(({ zone, site }) => ({
        value: zone.id,
        label: `${localized(zone.name, locale)} (${site.name})`,
      })),
      members: members.map((member) => ({ value: member.user_id, label: member.full_name })),
    },
  };
}

export function orderLabels(dict: Dictionary): OrderLabels {
  const t = dict.orders;
  return {
    legend: t.orderLegend,
    datesLegend: t.datesLegend,
    title: t.orderTitle,
    titleHint: t.orderTitleHint,
    category: t.category,
    status: t.status,
    supplier: t.supplier,
    noSupplier: t.noSupplier,
    zone: t.zone,
    noZone: t.noZone,
    responsible: t.responsible,
    nobody: t.nobody,
    orderedAt: t.orderedAt,
    deliveryAt: t.deliveryAt,
    returnAt: t.returnAt,
    total: t.total,
    totalHint: t.totalHint,
    optional: dict.common.optional,
  };
}
