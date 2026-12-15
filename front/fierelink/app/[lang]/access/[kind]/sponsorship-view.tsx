import { ActionButton } from "@/components/forms/action-button";
import { UploadForm } from "@/components/forms/upload-form";
import { SectionTitle } from "@/components/page-title";
import { Notice } from "@/components/ui/notice";
import { Facts } from "@/components/facts";
import { PaymentPanel } from "@/components/payment/payment-panel";
import { api } from "@/lib/api/client";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { formatMoney, localized } from "@/lib/i18n/format";

import { acceptQuote, startPayment, uploadArtwork } from "./actions";
import { AccessTitle } from "./access-title";
import { NoLink } from "./no-link";

// Same media types as the API: logos are images, booklet visuals may also be PDF.
const artworkFiles = {
  logo: "image/png,image/jpeg,image/webp",
  visual: "application/pdf,image/png,image/jpeg,image/webp",
} as const;

export async function SponsorshipView({
  token,
  locale,
  dict,
}: {
  token: string;
  locale: Locale;
  dict: Dictionary;
}) {
  const { data: sponsorship, response } = await api.GET("/api/v1/public/sponsorships/me", {
    params: { header: { "X-Access-Token": token } },
  });
  if (response.status === 404) {
    return <NoLink kind="sponsorship" locale={locale} dict={dict} expired />;
  }
  if (!sponsorship) throw new Error(`Sponsorship request failed with status ${response.status}`);
  const t = dict.access;
  const facts: [string, string][] = [
    [t.status, dict.enums.sponsorshipStatus[sponsorship.status]],
    [dict.partnerForm.type, dict.enums.sponsorshipType[sponsorship.type]],
  ];
  if (sponsorship.offer) facts.push([t.offer, localized(sponsorship.offer.name, locale)]);
  if (sponsorship.quote_amount) facts.push([t.quote, formatMoney(sponsorship.quote_amount, locale)]);
  if (sponsorship.amount) facts.push([t.amount, formatMoney(sponsorship.amount, locale)]);

  const artworks = [
    {
      kind: "logo",
      title: t.logoTitle,
      hint: t.logoHint,
      submit: t.logoSubmit,
      received: sponsorship.has_logo ? t.received : t.notReceived,
    },
    {
      kind: "visual",
      title: t.visualTitle,
      hint: t.fileHint,
      submit: t.visualSubmit,
      received: dict.enums.visualStatus[sponsorship.visual_status],
    },
  ] as const;

  return (
    <>
      <AccessTitle title={t.sponsorshipTitle} fair={sponsorship.fair} locale={locale} dict={dict} />
      <p className="mb-6 text-lg font-semibold">{sponsorship.company_name}</p>
      <Facts items={facts} />
      <PaymentPanel
        payment={sponsorship.payment}
        pay={startPayment.bind(null, "sponsorship", locale)}
        locale={locale}
        dict={dict}
      />

      {sponsorship.status === "declined" ? (
        <div className="mt-12">
          <Notice>{dict.errors.sponsorship_declined}</Notice>
        </div>
      ) : (
        <>
          {sponsorship.status === "quoted" && (
            <section aria-labelledby="quote-title" className="mt-12">
              <SectionTitle id="quote-title">{t.acceptTitle}</SectionTitle>
              <p className="mb-4 text-lg">{t.acceptText}</p>
              <ActionButton
                action={acceptQuote}
                label={t.acceptButton}
                pendingLabel={dict.common.sending}
                errors={dict.errors}
                errorTitle={dict.common.errorSummary}
              />
            </section>
          )}
          {artworks.map((artwork) => (
            <section key={artwork.kind} aria-labelledby={`${artwork.kind}-title`} className="mt-12">
              <SectionTitle id={`${artwork.kind}-title`}>{artwork.title}</SectionTitle>
              <p className="text-lg">{artwork.received}</p>
              <p className="mb-4 text-lg">{t.artworkHint}</p>
              <UploadForm
                action={uploadArtwork.bind(null, artwork.kind)}
                fileId={`${artwork.kind}-file`}
                fileLabel={t.file}
                fileHint={artwork.hint}
                accept={artworkFiles[artwork.kind]}
                submitLabel={artwork.submit}
                pendingLabel={dict.common.sending}
                doneMessage={t.uploaded}
                errors={dict.errors}
                errorTitle={dict.common.errorSummary}
              />
            </section>
          ))}
        </>
      )}
    </>
  );
}
