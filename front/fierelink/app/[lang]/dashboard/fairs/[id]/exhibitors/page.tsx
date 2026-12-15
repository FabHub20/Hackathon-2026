import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import {
  type BadgeTone,
  DashboardSection,
  DetailCard,
  EmptyState,
  StatusBadge,
} from "@/components/dashboard/shell";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import type { Schemas } from "@/lib/api/types";
import { intlLocales } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, formatNumber, formatShortDate } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/exhibitors">;

type FilterKey = "all" | "submitted" | "incomplete" | "to_call_back" | "confirmed" | "closed";

const statusTone: Record<Schemas["RegistrationStatus"], BadgeTone> = {
  draft: "neutral",
  submitted: "primary",
  incomplete: "warning",
  to_call_back: "warning",
  complete: "primary",
  confirmed: "success",
  rejected: "danger",
  cancelled: "danger",
};

function matchesFilter(status: Schemas["RegistrationStatus"], filter: FilterKey): boolean {
  if (filter === "all") return true;
  if (filter === "submitted") return status === "submitted" || status === "draft";
  if (filter === "incomplete") return status === "incomplete";
  if (filter === "to_call_back") return status === "to_call_back";
  if (filter === "confirmed") return status === "complete" || status === "confirmed";
  return status === "rejected" || status === "cancelled";
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).dashboard.registrations };
}

async function ExhibitorsList({ params, searchParams }: Props) {
  const [{ id }, query, locale, dict] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getDictionary(),
  ]);
  const t = dict.dashboard;
  const { headers } = await requireUser(locale);

  const [registrations, exhibitors, sites] = await Promise.all([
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
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/fairs/{parent_id}/sites", {
          headers,
          params: { path: { parent_id: id }, query: { limit, offset } },
        }),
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
  const standsByZone = await Promise.all(
    zonesBySite.flat().map((zone) =>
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
  const standNumbers = new Map(standsByZone.flat().map((s) => [s.id, s.number]));
  const exhibitorById = new Map(exhibitors.map((e) => [e.id, e]));

  const allRows = registrations
    .map((registration) => {
      const exhibitor = exhibitorById.get(registration.exhibitor_id);
      return {
        ...registration,
        company: exhibitor?.company_name ?? "",
        contactName: exhibitor?.contact_name ?? "",
        phone: exhibitor?.phone ?? "",
        standNumber: registration.stand_id ? standNumbers.get(registration.stand_id) ?? "" : "",
      };
    })
    .sort((a, b) => a.company.localeCompare(b.company, intlLocales[locale]));

  const rawFilter = typeof query.filter === "string" ? query.filter : "all";
  const activeFilter: FilterKey = (
    ["all", "submitted", "incomplete", "to_call_back", "confirmed", "closed"] as const
  ).includes(rawFilter as FilterKey)
    ? (rawFilter as FilterKey)
    : "all";

  const filters: { key: FilterKey; label: string }[] = [
    { key: "all", label: t.filterAll },
    { key: "submitted", label: t.filterSubmitted },
    { key: "incomplete", label: t.filterIncomplete },
    { key: "to_call_back", label: t.filterCallBack },
    { key: "confirmed", label: t.filterConfirmed },
    { key: "closed", label: t.filterClosed },
  ];

  const rows = allRows.filter((row) => matchesFilter(row.status, activeFilter));
  const baseHref = `/${locale}/dashboard/fairs/${id}/exhibitors`;

  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    {
      key: "company",
      header: t.company,
      isRowHeader: true,
      cell: (row) => (
        <Link
          href={`/${locale}/dashboard/registrations/${row.id}`}
          aria-label={fill(t.details, { name: row.company })}
          className="text-primary underline"
        >
          {row.company}
        </Link>
      ),
    },
    {
      key: "status",
      header: t.status,
      cell: (row) => (
        <StatusBadge tone={statusTone[row.status]}>
          {dict.enums.registrationStatus[row.status]}
        </StatusBadge>
      ),
    },
    {
      key: "stand",
      header: t.standColumn,
      cell: (row) =>
        row.standNumber
          ? `N° ${row.standNumber} (${dict.enums.standStatus[row.stand_status]})`
          : dict.enums.standStatus[row.stand_status],
    },
    {
      key: "meters",
      header: t.meters,
      cell: (row) => `${formatNumber(row.linear_meters, locale)} m`,
    },
    {
      key: "electricity",
      header: t.electricity,
      cell: (row) => (row.needs_electricity ? dict.common.yes : dict.common.no),
    },
    {
      key: "fee",
      header: t.fee,
      cell: (row) => (row.fee_amount ? formatMoney(row.fee_amount, locale) : ""),
    },
    {
      key: "submitted",
      header: t.submittedAt,
      cell: (row) => (row.submitted_at ? formatShortDate(row.submitted_at, locale) : ""),
    },
  ];

  return (
    <DashboardSection
      id="exhibitors-list"
      title={activeFilter === "to_call_back" ? t.callBackTitle : t.registrations}
      intro={
        activeFilter === "to_call_back"
          ? t.callBackIntro
          : fill(t.summary, { count: rows.length })
      }
    >
      <nav aria-label={t.status} className="mb-6">
        <ul className="flex flex-wrap gap-3">
          {filters.map((item) => {
            const count = allRows.filter((row) => matchesFilter(row.status, item.key)).length;
            const active = item.key === activeFilter;
            const href = item.key === "all" ? baseHref : `${baseHref}?filter=${item.key}`;
            return (
              <li key={item.key}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "inline-flex min-h-12 items-center rounded-lg bg-primary px-4 py-2 text-base font-bold text-text-light"
                      : "inline-flex min-h-12 items-center rounded-lg border-2 border-primary bg-bg-main px-4 py-2 text-base font-semibold text-primary hover:bg-secondary-light"
                  }
                >
                  {`${item.label} (${count})`}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {rows.length === 0 ? (
        <EmptyState message={t.noRegistrations} />
      ) : activeFilter === "to_call_back" ? (
        <ul className="space-y-4">
          {rows.map((row) => (
            <li key={row.id}>
              <DetailCard
                title={row.company}
                badge={<StatusBadge tone="warning">{dict.enums.registrationStatus[row.status]}</StatusBadge>}
                actions={
                  <Link
                    href={`/${locale}/dashboard/registrations/${row.id}`}
                    className="inline-flex min-h-12 items-center rounded-lg border-2 border-primary px-4 py-2 text-lg font-semibold text-primary hover:bg-secondary-light"
                  >
                    {fill(t.details, { name: row.company })}
                  </Link>
                }
              >
                <div className="space-y-2 text-lg">
                  {row.contactName && <p>{row.contactName}</p>}
                  {row.phone && (
                    <p>
                      <a href={`tel:${row.phone}`} className="font-bold text-primary underline">
                        {row.phone}
                      </a>
                    </p>
                  )}
                  {row.notes && <p className="whitespace-pre-line text-base text-text-body">{row.notes}</p>}
                </div>
              </DetailCard>
            </li>
          ))}
        </ul>
      ) : (
        <DataTable
          id="fair-exhibitors"
          caption={t.registrations}
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
        />
      )}
    </DashboardSection>
  );
}

export default async function FairExhibitorsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <ExhibitorsList {...props} />
    </Suspense>
  );
}
