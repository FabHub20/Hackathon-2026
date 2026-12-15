import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { PaymentForm } from "@/components/dashboard/payment-form";
import { QuoteForm } from "@/components/dashboard/partners/quote-form";
import { SponsorshipFollowUpForm } from "@/components/dashboard/partners/sponsorship-follow-up-form";
import { sponsorshipTone } from "@/components/dashboard/partners/sponsorship-tone";
import { DashboardSection, DetailCard, StatusBadge } from "@/components/dashboard/shell";
import { Facts } from "@/components/facts";
import { ActionButton } from "@/components/forms/action-button";
import { UploadForm } from "@/components/forms/upload-form";
import { PageTitle } from "@/components/page-title";
import { Notice } from "@/components/ui/notice";
import { api } from "@/lib/api/client";
import { zoneOptions } from "@/lib/api/fair-data";
import { receivedPaymentMethods, sponsorshipStatuses, visualStatuses } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, formatShortDate, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import {
  recordSponsorshipPayment,
  sendQuote,
  setSponsorshipDisplayed,
  updateSponsorshipFollowUp,
  uploadSponsorshipLogo,
  uploadSponsorshipVisual,
} from "../actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/partners/[sponsorshipId]">;

const CLOSED = ["paid", "displayed", "declined"];

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).dashboard.navPartners };
}

async function SponsorshipFile({ params }: Props) {
  const [{ id, sponsorshipId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.partners;
  const { headers } = await requireUser(locale);
  const sponsorship = expectData(
    await api.GET("/api/v1/sponsorships/{item_id}", { headers, params: { path: { item_id: sponsorshipId } } }),
    locale,
  );
  const [sponsor, offer, zones] = await Promise.all([
    api
      .GET("/api/v1/sponsors/{item_id}", { headers, params: { path: { item_id: sponsorship.sponsor_id } } })
      .then((result) => expectData(result, locale)),
    sponsorship.offer_id
      ? api
          .GET("/api/v1/partnership-offers/{item_id}", {
            headers,
            params: { path: { item_id: sponsorship.offer_id } },
          })
          .then((result) => expectData(result, locale))
      : undefined,
    zoneOptions(id, headers, locale),
  ]);
  const due = sponsorship.quote_amount ?? offer?.price;
  const open = !CLOSED.includes(sponsorship.status);
  const shared = { common: dict.common, errors: dict.errors };

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/partners`}>{t.backToPartners}</BackLink>
      <PageTitle level={2}
        intro={
          <StatusBadge tone={sponsorshipTone[sponsorship.status]}>
            {dict.enums.sponsorshipStatus[sponsorship.status]}
          </StatusBadge>
        }
      >
        {fill(t.detailTitle, { name: sponsor.company_name })}
      </PageTitle>

      <DashboardSection level={3} id="partner-contact" title={t.contact}>
        <Facts
          items={[
            [dict.partnerForm.contactName, sponsor.contact_name ?? ""],
            [
              dict.partnerForm.email,
              sponsor.email && (
                <a href={`mailto:${sponsor.email}`} className="text-primary underline">
                  {sponsor.email}
                </a>
              ),
            ],
            [
              dict.partnerForm.phone,
              sponsor.phone && (
                <a href={`tel:${sponsor.phone}`} className="text-primary underline">
                  {sponsor.phone}
                </a>
              ),
            ],
            [dict.partnerForm.address, sponsor.address ?? ""],
            [t.institution, sponsor.is_institution ? dict.common.yes : dict.common.no],
          ]}
        />
      </DashboardSection>

      <DashboardSection level={3} id="partner-request" title={t.request}>
        <Facts
          items={[
            [t.offer, offer ? `${localized(offer.name, locale)} (${formatMoney(offer.price, locale)})` : t.noOffer],
            [t.type, dict.enums.sponsorshipType[sponsorship.type]],
            [t.requestedOn, formatShortDate(sponsorship.created_at, locale)],
            [t.message, sponsorship.message ?? ""],
          ]}
        />
      </DashboardSection>

      <DashboardSection level={3} id="partner-quote" title={t.quoteTitle} intro={open ? t.quoteIntro : undefined}>
        <div className="space-y-6">
          {sponsorship.quote_amount && sponsorship.quote_sent_at && (
            <Notice>
              {fill(t.quoteSentOn, {
                amount: formatMoney(sponsorship.quote_amount, locale),
                date: formatShortDate(sponsorship.quote_sent_at, locale),
              })}
            </Notice>
          )}
          {open && (
            <QuoteForm
              action={sendQuote.bind(null, sponsorship.id, locale)}
              defaultAmount={due ?? ""}
              t={t}
              {...shared}
            />
          )}
        </div>
      </DashboardSection>

      <DashboardSection level={3} id="partner-payment" title={t.paymentTitle}>
        {sponsorship.amount ? (
          <Notice tone="success">{fill(t.paidAmount, { amount: formatMoney(sponsorship.amount, locale) })}</Notice>
        ) : (
          sponsorship.status !== "declined" && (
            <PaymentForm
              action={recordSponsorshipPayment.bind(null, sponsorship.id)}
              idPrefix="sponsorship-payment"
              dueAmount={due ? formatMoney(due, locale) : undefined}
              methods={receivedPaymentMethods.map((value) => ({ value, label: dict.enums.paymentMethod[value] }))}
              t={dict.payments}
              {...shared}
            />
          )
        )}
      </DashboardSection>

      <DashboardSection level={3} id="partner-artwork" title={t.artworkTitle} intro={t.artworkIntro}>
        <div className="space-y-6">
          <DetailCard
            badge={
              <StatusBadge tone={sponsorship.is_displayed ? "success" : "warning"}>
                {sponsorship.is_displayed ? t.displayed : t.notDisplayed}
              </StatusBadge>
            }
          >
            <div className="space-y-4 text-lg">
              {sponsorship.has_logo ? (
                <Image
                  src={`/api/dashboard/sponsorships/${sponsorship.id}/logo`}
                  alt={fill(t.logoAlt, { name: sponsor.company_name })}
                  width={240}
                  height={144}
                  unoptimized
                  className="h-36 w-auto rounded-lg border-2 border-secondary bg-bg-main object-contain p-2"
                />
              ) : (
                <p>{t.noLogo}</p>
              )}
              <p>
                {sponsorship.has_visual ? (
                  <a href={`/api/dashboard/sponsorships/${sponsorship.id}/visual`} className="text-primary underline">
                    {t.downloadVisual}
                  </a>
                ) : (
                  t.noVisual
                )}
                {` · ${dict.enums.visualStatus[sponsorship.visual_status]}`}
              </p>
              {sponsorship.status !== "declined" && (
                <ActionButton
                  action={setSponsorshipDisplayed.bind(null, sponsorship.id, !sponsorship.is_displayed)}
                  label={sponsorship.is_displayed ? t.hideDisplay : t.validateDisplay}
                  pendingLabel={dict.common.sending}
                  doneMessage={sponsorship.is_displayed ? t.displayDone : t.hideDone}
                  errors={dict.errors}
                  errorTitle={dict.common.errorSummary}
                  variant={sponsorship.is_displayed ? "secondary" : "primary"}
                />
              )}
            </div>
          </DetailCard>
          <div className="grid gap-6 lg:grid-cols-2">
            <DetailCard level={4} title={t.uploadLogo}>
              <UploadForm
                action={uploadSponsorshipLogo.bind(null, sponsorship.id)}
                fileId="partner-logo-file"
                fileLabel={t.uploadLogo}
                fileHint={t.uploadLogoHint}
                accept="image/png,image/jpeg,image/webp"
                submitLabel={t.uploadLogo}
                pendingLabel={dict.common.sending}
                doneMessage={t.logoUploaded}
                errors={dict.errors}
                errorTitle={dict.common.errorSummary}
              />
            </DetailCard>
            <DetailCard level={4} title={t.uploadVisual}>
              <UploadForm
                action={uploadSponsorshipVisual.bind(null, sponsorship.id)}
                fileId="partner-visual-file"
                fileLabel={t.uploadVisual}
                fileHint={t.uploadVisualHint}
                accept="application/pdf,image/png,image/jpeg,image/webp"
                submitLabel={t.uploadVisual}
                pendingLabel={dict.common.sending}
                doneMessage={t.visualUploaded}
                errors={dict.errors}
                errorTitle={dict.common.errorSummary}
              />
            </DetailCard>
          </div>
        </div>
      </DashboardSection>

      <DashboardSection level={3} id="partner-follow-up" title={t.followUpTitle}>
        <SponsorshipFollowUpForm
          action={updateSponsorshipFollowUp.bind(null, sponsorship.id)}
          sponsorship={sponsorship}
          // "Displayed" follows the validation button above, so it is only listed once reached.
          statuses={sponsorshipStatuses
            .filter((value) => value !== "displayed" || sponsorship.status === "displayed")
            .map((value) => ({ value, label: dict.enums.sponsorshipStatus[value] }))}
          visualStatuses={visualStatuses.map((value) => ({ value, label: dict.enums.visualStatus[value] }))}
          zones={zones}
          t={t}
          {...shared}
        />
      </DashboardSection>
    </>
  );
}

export default async function SponsorshipPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <SponsorshipFile {...props} />
    </Suspense>
  );
}
