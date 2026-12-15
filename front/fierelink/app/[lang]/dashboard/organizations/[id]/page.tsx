import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardSection, StatCard, StatGrid } from "@/components/dashboard/shell";
import { ButtonLink } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import { expiringSoon } from "@/lib/document-expiry";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/organizations/[id]">;

const openStatuses = new Set(["to_prepare", "in_progress", "submitted", "report_due"]);

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).organization.overviewTitle };
}

async function Overview({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.organization;
  const { headers } = await requireUser(locale);
  const path = { parent_id: id };
  const [suppliers, funders, applications, documents] = await Promise.all([
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/suppliers", { headers, params: { path, query } }),
    ),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/funders", { headers, params: { path, query } }),
    ),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/grant-applications", {
        headers,
        params: { path, query },
      }),
    ),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/organization-documents", {
        headers,
        params: { path, query },
      }),
    ),
  ]);
  const base = `/${locale}/dashboard/organizations/${id}`;
  const expiring = documents.filter((document) => expiringSoon(document.expires_at)).length;

  return (
    <DashboardSection id="organization-overview" title={t.overviewTitle} intro={t.overviewIntro}>
      <StatGrid>
        <StatCard label={t.statSuppliers} value={suppliers.length} />
        <StatCard label={t.statFunders} value={funders.length} />
        <StatCard
          label={t.statOpenApplications}
          value={applications.filter((application) => openStatuses.has(application.status)).length}
          tone="accent"
        />
        <StatCard label={t.statDocuments} value={documents.length} />
        <StatCard label={t.statExpiring} value={expiring} tone={expiring > 0 ? "warning" : "neutral"} />
      </StatGrid>
      <div className="mt-8 flex flex-wrap gap-4">
        <ButtonLink href={`${base}/grants`}>{t.navGrants}</ButtonLink>
        <ButtonLink href={`${base}/documents`} variant="secondary">
          {t.navDocuments}
        </ButtonLink>
        <ButtonLink href={`${base}/suppliers`} variant="secondary">
          {t.navSuppliers}
        </ButtonLink>
      </div>
    </DashboardSection>
  );
}

export default async function OrganizationPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Overview {...props} />
    </Suspense>
  );
}
