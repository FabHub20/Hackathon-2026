import type { Metadata } from "next";
import { Suspense } from "react";

import { OrganizationManager } from "@/components/admin/organization-manager";
import { DashboardSection } from "@/components/dashboard/shell";
import { api } from "@/lib/api/client";
import { countries, legalIdTypes, locales } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { recordTexts } from "@/lib/record-texts";
import { expectData, requireUser } from "@/lib/session";

import { createOrganization, deleteOrganization, updateOrganization } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.organizationsTitle };
}

async function Organizations() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.admin;
  const { headers } = await requireUser(locale);
  const organizations = expectData(await api.GET("/api/v1/organizations", { headers }), locale);
  return (
    <DashboardSection id="organizations" title={t.organizationsTitle} intro={t.organizationsIntro}>
      <OrganizationManager
        organizations={organizations}
        countries={countries.map((value) => ({ value, label: t.country[value] }))}
        locales={locales.map((value) => ({ value, label: dict.enums.locale[value] }))}
        legalIdTypes={legalIdTypes.map((value) => ({ value, label: dict.enums.legalIdType[value] }))}
        onCreate={createOrganization}
        onUpdate={updateOrganization}
        onDelete={deleteOrganization}
        labels={{
          name: t.organizationName,
          slug: t.slug,
          slugHint: t.slugHint,
          country: t.countryLabel,
          defaultLocale: t.defaultLocale,
          legalIdType: t.legalIdType,
          legalIdTypeNone: t.legalIdTypeNone,
          legalId: t.legalId,
          federation: t.federation,
          address: t.address,
          iban: t.iban,
          ibanHint: t.ibanHint,
          open: dict.organization.manage,
          optional: dict.common.optional,
        }}
        texts={recordTexts(dict, {
          empty: t.noOrganizations,
          add: t.addOrganization,
          editTitle: t.editOrganization,
          saved: t.organizationSaved,
          deleted: t.organizationDeleted,
        })}
        errors={dict.errors}
        areaHref={`/${locale}/dashboard/organizations`}
      />
    </DashboardSection>
  );
}

export default async function AdminOrganizationsPage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Organizations />
    </Suspense>
  );
}
