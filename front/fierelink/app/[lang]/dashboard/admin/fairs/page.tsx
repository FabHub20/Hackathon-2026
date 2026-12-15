import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import { DashboardSection, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import type { Schemas } from "@/lib/api/types";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { formatShortDate, localized } from "@/lib/i18n/format";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.fairsTitle };
}

async function Fairs() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.admin;
  const { headers } = await requireUser(locale);
  const fairs = await listAll(locale, (query) => api.GET("/api/v1/admin/fairs", { headers, params: { query } }));
  const columns: Column<Schemas["AdminFairRead"]>[] = [
    {
      key: "name",
      header: t.fairName,
      isRowHeader: true,
      cell: (fair) => (
        <Link href={`/${locale}/dashboard/fairs/${fair.id}`} className="text-primary underline">
          {localized(fair.name, locale)}
        </Link>
      ),
    },
    { key: "organization", header: t.organization, cell: (fair) => fair.organization_name },
    {
      key: "dates",
      header: t.dates,
      cell: (fair) => `${formatShortDate(fair.start_date, locale)} – ${formatShortDate(fair.end_date, locale)}`,
    },
    { key: "status", header: t.status, cell: (fair) => <StatusBadge>{dict.enums.fairStatus[fair.status]}</StatusBadge> },
  ];
  return (
    <DashboardSection id="all-fairs" title={t.fairsTitle} intro={t.fairsIntro}>
      {fairs.length === 0 ? (
        <EmptyState message={t.noFairs} />
      ) : (
        <DataTable id="all-fairs-table" caption={t.fairsTitle} columns={columns} rows={fairs} rowKey={(fair) => fair.id} />
      )}
    </DashboardSection>
  );
}

export default async function AdminFairsPage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Fairs />
    </Suspense>
  );
}
