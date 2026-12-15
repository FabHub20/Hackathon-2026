import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { type Column, DataTable } from "@/components/dashboard/data-table";
import { EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { PageTitle } from "@/components/page-title";
import { PrintButton } from "@/components/print-button";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import type { Schemas } from "@/lib/api/types";
import { bookletFormats } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatNumber } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/partners/booklet">;

// Largest first: covers and full pages are laid out before the smaller ads.
const FORMAT_ORDER = [...bookletFormats].reverse();
const PAID: Schemas["SponsorshipStatus"][] = ["paid", "displayed"];

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).partners.bookletTitle };
}

async function Booklet({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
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
  const offerById = new Map(offers.map((offer) => [offer.id, offer]));
  const rows = sponsorships
    .filter((row) => row.status !== "declined")
    .map((row) => {
      const offer = row.offer_id ? offerById.get(row.offer_id) : undefined;
      return {
        ...row,
        company: sponsorName.get(row.sponsor_id) ?? "",
        format: offer?.booklet_format ?? null,
        // Institutions may take several pages; otherwise the offer says how much of a page.
        pageShare: row.pages ?? offer?.booklet_page_fraction ?? null,
      };
    })
    .filter((row) => row.format !== null || row.type === "booklet_ad")
    .sort(
      (a, b) =>
        (a.format ? FORMAT_ORDER.indexOf(a.format) : FORMAT_ORDER.length) -
          (b.format ? FORMAT_ORDER.indexOf(b.format) : FORMAT_ORDER.length) ||
        a.company.localeCompare(b.company),
    );

  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    { key: "company", header: t.company, isRowHeader: true, cell: (row) => row.company },
    { key: "format", header: t.format, cell: (row) => (row.format ? dict.enums.bookletFormat[row.format] : "") },
    { key: "pages", header: t.pageFraction, cell: (row) => (row.pageShare ? formatNumber(row.pageShare, locale) : "") },
    {
      key: "visual",
      header: t.visualFile,
      cell: (row) => (
        <>
          <span className="block">{dict.enums.visualStatus[row.visual_status]}</span>
          {row.has_visual && (
            <a
              href={`/api/dashboard/sponsorships/${row.id}/visual`}
              className="text-primary underline print:no-underline"
            >
              {fill(t.download, { name: row.company })}
            </a>
          )}
        </>
      ),
    },
    {
      key: "payment",
      header: t.paymentState,
      cell: (row) =>
        PAID.includes(row.status) ? (
          <StatusBadge tone="success">{dict.enums.sponsorshipStatus.paid}</StatusBadge>
        ) : (
          <StatusBadge tone="warning">{t.notPaid}</StatusBadge>
        ),
    },
  ];

  return (
    <>
      <div className="print:hidden">
        <BackLink href={`/${locale}/dashboard/fairs/${id}/partners`}>{t.backToPartners}</BackLink>
      </div>
      <PageTitle level={2} intro={t.bookletIntro}>{t.bookletTitle}</PageTitle>
      <div className="mb-6">
        <PrintButton label={t.print} />
      </div>
      {rows.length === 0 ? (
        <EmptyState message={t.bookletEmpty} />
      ) : (
        <DataTable id="booklet" caption={t.bookletTitle} columns={columns} rows={rows} rowKey={(row) => row.id} />
      )}
    </>
  );
}

export default async function BookletPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Booklet {...props} />
    </Suspense>
  );
}
