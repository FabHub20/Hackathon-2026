import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";

import { FairForm } from "@/components/dashboard/fair-form";
import { PricingForm } from "@/components/dashboard/pricing-form";
import { DashboardSection, DetailCard } from "@/components/dashboard/shell";
import { SitesManager } from "@/components/dashboard/sites-manager";
import { ActionButton } from "@/components/forms/action-button";
import { UploadForm } from "@/components/forms/upload-form";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import { fairStatuses } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { expectData, requireUser } from "@/lib/session";

import {
  createSite,
  deleteFairCover,
  deleteSite,
  saveFairPricing,
  updateFair,
  updateSite,
  uploadFairCover,
} from "../../actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/settings">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).dashboard.settingsTitle };
}

async function FairSettings({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.dashboard;
  const { headers } = await requireUser(locale);
  const [fairResult, pricingResult, sites] = await Promise.all([
    api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: id } } }),
    api.GET("/api/v1/fairs/{fair_id}/pricing", { headers, params: { path: { fair_id: id } } }),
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
  const fair = expectData(fairResult, locale);
  const pricing = pricingResult.response.ok ? pricingResult.data : undefined;

  return (
    <>
      <DashboardSection id="fair-general" title={t.fairInfoTitle}>
        <FairForm
          action={updateFair.bind(null, fair.id)}
          fair={fair}
          statuses={fairStatuses.map((value) => ({
            value,
            label: dict.enums.fairStatus[value],
          }))}
          t={t}
          common={dict.common}
          errors={dict.errors}
          submitLabel={dict.common.save}
          doneMessage={t.fairSaved}
        />
      </DashboardSection>

      <DashboardSection id="fair-cover" title={t.coverTitle}>
        <DetailCard>
          <div className="space-y-6">
            {fair.has_cover_image && (
              <div className="space-y-4">
                <Image
                  src={`/api/dashboard/fairs/${fair.id}/cover`}
                  alt=""
                  width={1200}
                  height={600}
                  unoptimized
                  className="h-auto max-h-72 w-full rounded-lg border-2 border-secondary object-cover"
                />
                <ActionButton
                  action={deleteFairCover.bind(null, fair.id)}
                  label={t.coverDelete}
                  pendingLabel={dict.common.sending}
                  doneMessage={t.coverDeleted}
                  errors={dict.errors}
                  errorTitle={dict.common.errorSummary}
                  variant="secondary"
                />
              </div>
            )}
            <UploadForm
              action={uploadFairCover.bind(null, fair.id)}
              fileId="fair-cover-file"
              fileLabel={t.coverTitle}
              fileHint={t.coverHint}
              accept="image/png,image/jpeg,image/webp"
              submitLabel={t.coverUpload}
              pendingLabel={dict.common.sending}
              doneMessage={t.coverUploaded}
              errors={dict.errors}
              errorTitle={dict.common.errorSummary}
            />
          </div>
        </DetailCard>
      </DashboardSection>

      <DashboardSection id="fair-pricing" title={t.pricingTitle}>
        <PricingForm
          action={saveFairPricing.bind(null, fair.id)}
          pricing={pricing}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </DashboardSection>

      <DashboardSection id="fair-sites" title={t.sitesTitle}>
        <SitesManager
          sites={sites}
          mapHref={`/${locale}/dashboard/fairs/${fair.id}/map`}
          onCreate={createSite.bind(null, fair.id)}
          onUpdate={updateSite}
          onDelete={deleteSite}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </DashboardSection>
    </>
  );
}

export default async function FairSettingsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <FairSettings {...props} />
    </Suspense>
  );
}
