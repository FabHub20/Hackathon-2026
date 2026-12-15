import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";

import { FairHero } from "@/components/fair/fair-hero";
import { FairPhotoGallery } from "@/components/fair/fair-photo-gallery";
import { FairProgressSection } from "@/components/fair/fair-progress-section";
import { FairQuickCards } from "@/components/fair/fair-quick-cards";
import { FairVenueBanner } from "@/components/fair/fair-venue-banner";
import { FairPracticalInfo } from "@/components/fair-practical-info";
import { LegalLinks } from "@/components/legal-links";
import { FairProgram } from "@/components/fair-program";
import { PublicFairMap } from "@/components/map/public-fair-map";
import { ShareButtons } from "@/components/share-buttons";
import { getPublicFair, getPublicFairs } from "@/lib/api/public";
import type { Locale } from "@/lib/i18n/config";
import { type Dictionary, getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatDate, localized } from "@/lib/i18n/format";
import { PUBLIC_APP_URL } from "@/lib/public-url";

type Props = PageProps<"/[lang]/fairs/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [fair, locale, dict] = await Promise.all([getPublicFair(slug), getLocale(), getDictionary()]);
  const title = localized(fair.name, locale);
  const description =
    localized(fair.description, locale) ||
    fill(dict.share.message, { name: title, dates: fairDates(fair, locale, dict) });
  return {
    title,
    description,
    alternates: { canonical: `/${locale}/fairs/${slug}` },
    openGraph: {
      type: "website",
      title,
      description,
      url: `/${locale}/fairs/${slug}`,
      siteName: dict.meta.title,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

function fairDates(fair: { start_date: string; end_date: string }, locale: Locale, dict: Dictionary) {
  return fill(dict.common.dateRange, {
    start: formatDate(fair.start_date, locale),
    end: formatDate(fair.end_date, locale),
  });
}

async function FairDetail({ params }: Props) {
  const { slug } = await params;
  const [fair, allFairs, locale, dict] = await Promise.all([
    getPublicFair(slug),
    getPublicFairs(),
    getLocale(),
    getDictionary(),
  ]);
  const base = `/${locale}/fairs/${slug}`;
  const partners = fair.partners.filter((partner) => partner.shown_on_website);
  const announcements = fair.announcements.filter((item) => item.audience === "public");
  const hasMap = fair.zones.length > 0 || fair.sites.some((s) => s.latitude && s.longitude);
  const hasPracticalDetails =
    fair.zones.some((zone) => zone.type !== "stands") ||
    fair.sites.some((s) => s.latitude && s.longitude);

  return (
    <div data-fullbleed-hero="fair" className="min-h-screen bg-bg-surface pb-20 md:pb-0">
      {/* 1. Full-bleed photographic hero with transparent header & 30 swaying bunting flags */}
      <FairHero fair={fair} locale={locale} dict={dict} hasMap={hasMap} />

      {/* Main editorial container (1280px, 40px desktop gutters — exact mockup width) */}
      <div className="mx-auto max-w-[1280px] px-5 sm:px-10">
        {/* 2. Floating 4-card « En bref » summary strip */}
        <FairQuickCards fair={fair} locale={locale} dict={dict} />

        {/* 3. « La foire se remplit » live progress bars */}
        <FairProgressSection fair={fair} locale={locale} dict={dict} />

        {/* 4. « Au programme » interactive day switcher + 4-color festival cards */}
        <FairProgram events={fair.program} locale={locale} dict={dict} />

        {/* 5. « Un air de déjà-vu ? » 4-photo Corsican village fair gallery */}
        <FairPhotoGallery dict={dict} />

        {/* 6. Interactive OpenStreetMap Fair Plan */}
        {hasMap && (
          <section id="plan" aria-labelledby="fair-map" className="mt-[72px] space-y-5">
            <h2
              id="fair-map"
              className="disp m-0 text-[36px] font-extrabold leading-[1.05] text-text-dark sm:text-[44px]"
            >
              {dict.fair.mapTitle}
            </h2>
            <div className="rounded-[22px] bg-bg-main p-5 shadow-[0_8px_24px_rgba(60,30,10,0.09)] sm:p-7">
              <PublicFairMap
                currentFairSlug={fair.slug}
                allFairs={allFairs}
                sites={fair.sites}
                zones={fair.zones}
                program={fair.program}
                partners={fair.partners}
                locale={locale}
                dict={dict}
              />
            </div>
          </section>
        )}

        {/* 7. Announcements (when published) */}
        {announcements.length > 0 && (
          <section aria-labelledby="news" className="mt-[72px] space-y-5">
            <h2
              id="news"
              className="disp m-0 text-[36px] font-extrabold leading-[1.05] text-text-dark sm:text-[44px]"
            >
              {dict.fair.news}
            </h2>
            <ul className="grid gap-4 md:grid-cols-2">
              {announcements.map((item) => (
                <li
                  key={item.id}
                  className="lift rounded-[22px] bg-bg-main p-6 shadow-[0_8px_24px_rgba(60,30,10,0.08)]"
                >
                  <h3 className="m-0 text-[21px] font-bold text-text-dark">
                    {localized(item.title, locale)}
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-[17px] text-text-body">
                    {localized(item.body, locale)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 8. Local offers: sleep, eat, visit */}
        {fair.local_offers.length > 0 && (
          <section aria-labelledby="local" className="mt-[72px] space-y-5">
            <h2
              id="local"
              className="disp m-0 text-[36px] font-extrabold leading-[1.05] text-text-dark sm:text-[44px]"
            >
              {dict.fair.localOffers}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {fair.local_offers.map((offer) => (
                <li
                  key={offer.id}
                  className="lift flex flex-col rounded-[22px] bg-bg-main p-6 shadow-[0_8px_24px_rgba(60,30,10,0.08)]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="m-0 text-[20px] font-bold text-text-dark">{offer.name}</h3>
                    <span className="rounded-full bg-violet-soft px-3 py-0.5 text-sm font-bold text-primary">
                      {dict.enums.localOfferType[offer.type]}
                    </span>
                  </div>
                  {offer.description && (
                    <p className="mt-2 flex-1 whitespace-pre-line text-[16px] text-text-body">
                      {localized(offer.description, locale)}
                    </p>
                  )}
                  {offer.address && (
                    <p className="mt-2 text-[15px] font-semibold text-text-body">{offer.address}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-4">
                    {offer.phone && (
                      <a
                        href={`tel:${offer.phone}`}
                        className="inline-flex min-h-[44px] items-center font-bold text-primary underline"
                      >
                        {offer.phone}
                      </a>
                    )}
                    {offer.url && (
                      <a
                        href={offer.url}
                        className="inline-flex min-h-[44px] items-center font-bold text-primary underline"
                        rel="noopener noreferrer"
                      >
                        {offer.url}
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 9. Partners */}
        {partners.length > 0 && (
          <section aria-labelledby="partners" className="mt-[72px] space-y-5">
            <h2
              id="partners"
              className="disp m-0 text-[36px] font-extrabold leading-[1.05] text-text-dark sm:text-[44px]"
            >
              {dict.fair.partners}
            </h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {partners.map((partner) => (
                <li
                  key={partner.sponsorship_id}
                  className="lift flex flex-col items-center justify-center gap-3 rounded-[22px] bg-bg-main p-6 text-center shadow-[0_8px_24px_rgba(60,30,10,0.08)]"
                >
                  {partner.has_logo && (
                    <Image
                      src={`/api/partners/${partner.sponsorship_id}/logo`}
                      alt={fill(dict.fair.logoOf, { name: partner.company_name })}
                      width={160}
                      height={96}
                      unoptimized
                      className="h-20 w-auto object-contain"
                    />
                  )}
                  <span className="text-[18px] font-bold text-text-dark">
                    {partner.company_name}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 10. « Venir à la foire » signature rounded purple practical card */}
        <FairVenueBanner fair={fair} dict={dict} />

        {/* 11. Detailed GPS directions & Share strip */}
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {hasPracticalDetails && (
            <section
              aria-labelledby="practical-details"
              className="rounded-[22px] bg-bg-main p-6 shadow-[0_8px_24px_rgba(60,30,10,0.08)]"
            >
              <h2
                id="practical-details"
                className="disp m-0 text-[26px] font-extrabold text-text-dark"
              >
                {dict.fair.places}
              </h2>
              <div className="mt-4">
                <FairPracticalInfo
                  sites={fair.sites}
                  zones={fair.zones}
                  locale={locale}
                  dict={dict}
                  hasMap={hasMap}
                />
              </div>
            </section>
          )}

          <section
            aria-labelledby="share"
            className={`rounded-[22px] bg-bg-main p-6 shadow-[0_8px_24px_rgba(60,30,10,0.08)] ${
              hasPracticalDetails ? "" : "lg:col-span-2"
            }`}
          >
            <h2 id="share" className="disp m-0 text-[26px] font-extrabold text-text-dark">
              {dict.share.title}
            </h2>
            <p className="mt-2 text-[17px] text-text-body">{dict.share.intro}</p>
            <div className="mt-4">
              <ShareButtons
                url={`${PUBLIC_APP_URL}${base}`}
                message={fill(dict.share.message, {
                  name: localized(fair.name, locale),
                  dates: fairDates(fair, locale, dict),
                })}
                t={dict.share}
                newTab={dict.common.newTab}
              />
            </div>
          </section>
        </div>
      </div>

      {/* Exact mockup footer with Wikimedia Commons CC BY-SA photo credit + Privacy link */}
      <footer className="mx-auto mt-14 max-w-[1280px] border-t border-track px-5 pb-7 pt-5 text-[15px] text-text-body sm:px-10 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="m-0 max-w-[78ch]">{dict.fair.photoCredits}</p>
          <LegalLinks locale={locale} dict={dict} />
        </div>
      </footer>
    </div>
  );
}

export default async function FairPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="p-10 text-lg">{dict.common.loading}</p>}>
      <FairDetail {...props} />
    </Suspense>
  );
}
