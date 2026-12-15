import Link from "next/link";
import { Suspense } from "react";

import { BuntingGarland } from "@/components/fair/bunting-garland";
import { LanguageLinks, LanguageSwitcher } from "@/components/language-switcher";
import { BrandLogo } from "@/components/ui/brand-logo";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/**
 * Desktop transparent festival header + swaying 30-flag bunting floating over the Home map.
 * On mobile (< md), FairsOverviewMap renders the dedicated compact app bar matching the mobile mockup.
 */
export function HomeHeroHeader({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[450] hidden md:block">
      <div
        className="pb-6"
        style={{
          background:
            "linear-gradient(180deg, rgba(40,18,58,0.88) 0%, rgba(40,18,58,0.52) 62%, rgba(40,18,58,0) 100%)",
        }}
      >
        <header className="pointer-events-auto relative flex flex-wrap items-center gap-x-7 gap-y-3 px-5 py-[18px] text-white sm:px-10 print:hidden">
          <Link
            href={`/${locale}`}
            className="inline-flex min-h-[44px] items-center no-underline hover:opacity-95"
          >
            <BrandLogo title={dict.meta.title} inverted />
          </Link>

          <nav aria-label={dict.layout.mainNav} className="flex flex-1 flex-wrap gap-1">
            <a
              href="#foires"
              className="inline-flex min-h-[44px] items-center rounded-[10px] px-[14px] py-[10px] font-bold text-white no-underline transition-colors hover:bg-white/15 hover:text-white"
            >
              {dict.home.currentFairs}
            </a>
            <Link
              href={`/${locale}/dashboard`}
              prefetch={false}
              className="inline-flex min-h-[44px] items-center rounded-[10px] px-[14px] py-[10px] font-bold text-white/95 no-underline transition-colors hover:bg-white/15 hover:text-white"
            >
              {dict.layout.organizerSpace}
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Suspense fallback={<LanguageLinks label={dict.layout.language} current={locale} />}>
              <LanguageSwitcher label={dict.layout.language} current={locale} />
            </Suspense>
          </div>
        </header>

        <BuntingGarland />
      </div>
    </div>
  );
}
