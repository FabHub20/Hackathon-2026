import type { Metadata } from "next";
import { Suspense } from "react";

import { FairPhotoGallery } from "@/components/fair/fair-photo-gallery";
import { FairCard } from "@/components/fair-card";
import { LegalLinks } from "@/components/legal-links";
import { HomeHeroHeader } from "@/components/home/home-hero-header";
import { FairsOverviewMap } from "@/components/map/fairs-overview-map";
import { getPublicFairs } from "@/lib/api/public";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).home.title };
}

async function FairHomeContent() {
  const [locale, dict, fairs] = await Promise.all([getLocale(), getDictionary(), getPublicFairs()]);

  const homeFooter = (
    <footer className="mx-auto mt-14 max-w-[1280px] border-t border-track px-5 pb-7 pt-5 text-[15px] text-text-body sm:px-10 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="m-0 max-w-[78ch]">{dict.fair.photoCredits}</p>
        <LegalLinks locale={locale} dict={dict} />
      </div>
    </footer>
  );

  if (fairs.length === 0) {
    return (
      <div data-fullbleed-hero="home" className="min-h-screen bg-bg-surface pb-20 md:pb-0">
        <section
          className="relative flex min-h-[420px] flex-col bg-primary bg-cover bg-center"
          style={{ backgroundImage: 'url("/images/fairs/vezzani-fete.jpg")' }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(40,18,58,.65) 0%, rgba(40,18,58,.9) 100%)",
            }}
          />
          <HomeHeroHeader locale={locale} dict={dict} />
          <div className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-end px-5 pb-12 pt-36 text-white sm:px-10">
            <h1 className="disp text-[44px] font-extrabold leading-[1.0] text-white sm:text-[64px]">
              {dict.home.title}
            </h1>
            <p className="mt-3 max-w-[46ch] text-xl text-white/95">{dict.home.noFairs}</p>
          </div>
        </section>
        <div className="mx-auto max-w-[1280px] px-5 sm:px-10">
          <FairPhotoGallery dict={dict} />
        </div>
        {homeFooter}
      </div>
    );
  }

  const desktopBelow = (
    <>
      <div className="mx-auto max-w-[1280px] px-5 sm:px-10">
        <section id="foires" aria-labelledby="fairs-list-title" className="mt-16 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1
                id="fairs-list-title"
                className="disp m-0 text-[36px] font-extrabold leading-[1.05] text-text-dark sm:text-[44px]"
              >
                {dict.home.title}
              </h1>
              <p className="mt-2 max-w-[54ch] text-[18px] text-text-body">{dict.home.intro}</p>
            </div>
            <span className="inline-flex items-center rounded-full bg-tabs-bg px-4 py-1.5 text-base font-bold text-primary">
              {dict.home.fairsTitle} ({fairs.length})
            </span>
          </div>

          <ul className="grid gap-6 md:grid-cols-2">
            {fairs.map((fair, index) => (
              <li key={fair.slug}>
                <FairCard fair={fair} locale={locale} dict={dict} index={index} />
              </li>
            ))}
          </ul>
        </section>

        <FairPhotoGallery dict={dict} />
      </div>
      {homeFooter}
    </>
  );

  return (
    <div data-fullbleed-hero="home" className="min-h-screen bg-bg-surface">
      <FairsOverviewMap
        fairs={fairs}
        locale={locale}
        dict={dict}
        headerSlot={<HomeHeroHeader locale={locale} dict={dict} />}
        desktopBelowSlot={desktopBelow}
        mobileListFooterSlot={
          <>
            <FairPhotoGallery dict={dict} />
            {homeFooter}
          </>
        }
      />
    </div>
  );
}

export default async function HomePage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="p-10 text-lg">{dict.common.loading}</p>}>
      <FairHomeContent />
    </Suspense>
  );
}
