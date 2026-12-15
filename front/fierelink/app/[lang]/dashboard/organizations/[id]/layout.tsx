import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { FairNav } from "@/components/dashboard/fair-nav";
import { api } from "@/lib/api/client";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { expectData, requireUser } from "@/lib/session";

type Props = LayoutProps<"/[lang]/dashboard/organizations/[id]">;

async function OrganizationHeader({ params }: { params: Props["params"] }) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.organization;
  const { headers } = await requireUser(locale);
  const organization = expectData(
    await api.GET("/api/v1/organizations/{organization_id}", {
      headers,
      params: { path: { organization_id: id } },
    }),
    locale,
  );
  const base = `/${locale}/dashboard/organizations/${organization.id}`;
  return (
    <>
      <BackLink href={`/${locale}/dashboard`}>{dict.dashboard.backToDashboard}</BackLink>
      <h1 className="mb-6 text-3xl font-bold text-text-dark">{organization.name}</h1>
      <FairNav
        label={t.navLabel}
        items={[
          { href: base, label: t.navOverview, exact: true },
          { href: `${base}/members`, label: t.navMembers },
          { href: `${base}/suppliers`, label: t.navSuppliers },
          { href: `${base}/grants`, label: t.navGrants },
          { href: `${base}/documents`, label: t.navDocuments },
          { href: `${base}/payments`, label: t.navPayments },
        ]}
      />
    </>
  );
}

export default async function OrganizationLayout({ children, params }: Props) {
  const dict = await getDictionary();
  return (
    <>
      <Suspense fallback={<p className="mb-6 text-lg">{dict.common.loading}</p>}>
        <OrganizationHeader params={params} />
      </Suspense>
      {children}
    </>
  );
}
