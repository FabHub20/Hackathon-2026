import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import { FilterNav } from "@/components/dashboard/filter-nav";
import { PartnershipOffersManager } from "@/components/dashboard/partners/partnership-offers-manager";
import { sponsorshipTone } from "@/components/dashboard/partners/sponsorship-tone";
import { DashboardSection, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ButtonLink } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import type { Schemas } from "@/lib/api/types";
import { intlLocales } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { deletePartnershipOffer, savePartnershipOffer } from "./actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/partners">;
type Status = Schemas["SponsorshipStatus"];

const FILTERS: Record<string, Status[]> = {
  all: ["requested", "quoted", "accepted", "paid", "displayed", "declined"],
  to_quote: ["requested"],
  waiting: ["quoted", "accepted"],
  paid: ["paid", "displayed"],
  declined: ["declined"],
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).dashboard.navPartners };
}

async function Partners({ params, searchParams }: Props) {
  const [{ id }, query, locale, dict] = await Promise.all([params, searchParams, getLocale(), getDictionary()]);
  const t = dict.partners;
  const { headers } = await requireUser(locale);
  const fair = expectData(
    await api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: id } } }),
    locale,
  );
  const [sponsorships, sponsors, offers] = await Promise.all([
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/fairs/{parent_id}/sponsorships", {
          headers,
          params: { path: { parent_id: id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/organizations/{parent_id}/sponsors", {
          headers,
          params: { path: { parent_id: fair.organization_id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/fairs/{parent_id}/partnership-offers", {
          headers,
          params: { path: { parent_id: id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
  ]);
  const sponsorName = new Map(sponsors.map((sponsor) => [sponsor.id, sponsor.company_name]));
  const offerName = new Map(offers.map((offer) => [offer.id, localized(offer.name, locale)]));
  const rows = sponsorships
    .map((row) => ({ ...row, company: sponsorName.get(row.sponsor_id) ?? "" }))
    .sort((a, b) => a.company.localeCompare(b.company, intlLocales[locale]));
  const filter = typeof query.filter === "string" && Object.hasOwn(FILTERS, query.filter) ? query.filter : "all";
  const visible = rows.filter((row) => FILTERS[filter].includes(row.status));
  const base = `/${locale}/dashboard/fairs/${id}/partners`;
  const filterLabels: Record<string, string> = {
    all: t.filterAll,
    to_quote: t.filterToQuote,
    waiting: t.filterWaiting,
    paid: t.filterPaid,
    declined: t.filterDeclined,
  };

  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    {
      key: "company",
      header: t.company,
      isRowHeader: true,
      cell: (row) => (
        <Link
          href={`${base}/${row.id}`}
          aria-label={fill(t.open, { name: row.company })}
          className="text-primary underline"
        >
          {row.company}
        </Link>
      ),
    },
    {
      key: "offer",
      header: t.offer,
      cell: (row) => (row.offer_id ? offerName.get(row.offer_id) : dict.enums.sponsorshipType[row.type]),
    },
    {
      key: "status",
      header: t.status,
      cell: (row) => <StatusBadge tone={sponsorshipTone[row.status]}>{dict.enums.sponsorshipStatus[row.status]}</StatusBadge>,
    },
    { key: "quote", header: t.quote, cell: (row) => (row.quote_amount ? formatMoney(row.quote_amount, locale) : "") },
    { key: "amount", header: t.amount, cell: (row) => (row.amount ? formatMoney(row.amount, locale) : "") },
    { key: "visual", header: t.visual, cell: (row) => dict.enums.visualStatus[row.visual_status] },
  ];

  return (
    <>
      <DashboardSection
        id="partner-requests"
        title={t.requestsTitle}
        intro={fill(t.requestsIntro, { count: visible.length })}
        action={<ButtonLink href={`${base}/booklet`} variant="secondary">{t.bookletLink}</ButtonLink>}
      >
        <FilterNav
          label={t.filterLabel}
          items={Object.entries(FILTERS).map(([key, statuses]) => ({
            href: key === "all" ? base : `${base}?filter=${key}`,
            label: filterLabels[key],
            count: rows.filter((row) => statuses.includes(row.status)).length,
            active: key === filter,
          }))}
        />
        {visible.length === 0 ? (
          <EmptyState message={t.noRequests} />
        ) : (
          <DataTable id="partner-requests-table" caption={t.requestsTitle} columns={columns} rows={visible} rowKey={(row) => row.id} />
        )}
      </DashboardSection>

      <DashboardSection id="partnership-offers" title={t.offersTitle} intro={t.offersIntro}>
        <PartnershipOffersManager
          offers={offers}
          onSave={savePartnershipOffer.bind(null, id)}
          onDelete={deletePartnershipOffer}
          locale={locale}
          dict={{ partners: t, common: dict.common, enums: dict.enums, dashboard: dict.dashboard, errors: dict.errors }}
        />
      </DashboardSection>
    </>
  );
}

export default async function FairPartnersPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Partners {...props} />
    </Suspense>
  );
}
