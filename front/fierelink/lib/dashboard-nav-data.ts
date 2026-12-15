import "server-only";

import { cache } from "react";

import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

export type DashboardFairNavItem = {
  id: string;
  organizationId: string;
  organizationName: string;
  slug: string;
  name: string;
  startDate: string;
  endDate: string;
  status: Schemas["FairStatus"];
  hasCoverImage: boolean;
};

export type DashboardOrgNavItem = {
  id: string;
  name: string;
  slug: string;
  role: "organizer" | "volunteer";
};

export type DashboardContextData = {
  user: Schemas["MeRead"];
  headers: { Authorization: string };
  organizations: DashboardOrgNavItem[];
  fairs: DashboardFairNavItem[];
};

/**
 * Request-deduplicated loader shared between DashboardLayout and Dashboard pages so we never
 * double-fetch /auth/me, organizations, or fairs during a single navigation.
 */
export const loadDashboardContext = cache(async (locale: Locale): Promise<DashboardContextData> => {
  const { user, headers } = await requireUser(locale);
  const organizations: DashboardOrgNavItem[] = user.is_platform_admin
    ? expectData(await api.GET("/api/v1/organizations", { headers }), locale).map((org) => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        role: "organizer" as const,
      }))
    : user.organizations.map((org) => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        role: org.role,
      }));

  const fairLists = await Promise.all(
    organizations.map(async (org) => {
      if (org.role !== "organizer") return [] as DashboardFairNavItem[];
      const items = await allPages(async (limit, offset) =>
        expectData(
          await api.GET("/api/v1/organizations/{parent_id}/fairs", {
            headers,
            params: { path: { parent_id: org.id }, query: { limit, offset } },
          }),
          locale,
        ),
      );
      return items.map((fair) => ({
        id: fair.id,
        organizationId: org.id,
        organizationName: org.name,
        slug: fair.slug,
        name: localized(fair.name, locale),
        startDate: fair.start_date,
        endDate: fair.end_date,
        status: fair.status,
        hasCoverImage: fair.has_cover_image,
      }));
    }),
  );

  return {
    user,
    headers,
    organizations,
    fairs: fairLists.flat(),
  };
});
