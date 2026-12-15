import Link from "next/link";
import { Suspense } from "react";

import { BuntingGarland } from "@/components/fair/bunting-garland";
import { LanguageLinks, LanguageSwitcher } from "@/components/language-switcher";
import { BrandLogo } from "@/components/ui/brand-logo";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";

type Fair = Schemas["PublicFairDetail"];

function countdownLabel(fair: Fair, dict: Dictionary): string | null {
  const start = new Date(`${fair.start_date}T09:00:00`);
  const end = new Date(`${fair.end_date}T23:59:59`);
  const now = new Date();
  if (now >= start && now <= end) return dict.fair.countdownNow;
  const diffDays = Math.ceil((start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return dict.fair.countdownTomorrow;
  if (diffDays > 1) return fill(dict.fair.countdownDays, { days: diffDays });
  if (fair.edition) return fill(dict.home.edition, { edition: fair.edition });
  return dict.enums.fairStatus[fair.status];
}

/**
 * Full-bleed hero matching the FiereLink public fair mockup:
 * real Corsican fair backdrop, rich purple gradient veil, transparent header,
 * swaying 30-flag bunting, countdown pill, bold Bricolage Grotesque title & CTAs.
 */
export function FairHero({
  fair,
  locale,
  dict,
  hasMap,
}: {
  fair: Fair;
  locale: Locale;
  dict: Dictionary;
  hasMap: boolean;
}) {
  const base = `/${locale}/fairs/${fair.slug}`;
  const title = localized(fair.name, locale);
  const description = localized(fair.description, locale);
  const badge = countdownLabel(fair, dict);
  const heroBg = fair.has_cover_image
    ? `/api/fairs/${fair.slug}/cover`
    : "/images/fairs/vezzani-fete.jpg";

  return (
    <section
      aria-labelledby="titre"
      className="relative flex min-h-[600px] flex-col bg-primary"
      style={{
        backgroundImage: `url("${heroBg}")`,
        backgroundPosition: "center 35%",
        backgroundSize: "cover",
      }}
    >
      {/* Exact purple dusk gradient veil for crisp white text contrast */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(40,18,58,.6) 0%, rgba(40,18,58,.2) 30%, rgba(40,18,58,.25) 50%, rgba(40,18,58,.92) 100%)",
        }}
      />

      {/* Transparent hero header matching the mockup */}
      <header className="relative z-20 flex flex-wrap items-center gap-x-7 gap-y-4 px-5 py-[18px] text-white sm:px-10 print:hidden">
        <Link
          href={`/${locale}`}
          className="inline-flex min-h-[44px] items-center rounded-[12px] no-underline"
        >
          <BrandLogo title={dict.meta.title} inverted />
        </Link>

        <nav aria-label={dict.fair.heroNavMenu} className="flex flex-1 flex-wrap gap-1">
          <a
            href="#programme"
            className="inline-flex min-h-[44px] items-center rounded-[10px] px-[14px] py-[10px] font-bold text-white no-underline transition-colors hover:bg-white/15 hover:text-white"
          >
            {dict.fair.program}
          </a>
          {hasMap && (
            <a
              href="#plan"
              className="inline-flex min-h-[44px] items-center rounded-[10px] px-[14px] py-[10px] font-bold text-white no-underline transition-colors hover:bg-white/15 hover:text-white"
            >
              {dict.fair.navPlan}
            </a>
          )}
          <a
            href="#infos"
            className="inline-flex min-h-[44px] items-center rounded-[10px] px-[14px] py-[10px] font-bold text-white no-underline transition-colors hover:bg-white/15 hover:text-white"
          >
            {dict.fair.navInfos}
          </a>
          <Link
            href={`/${locale}/dashboard`}
            prefetch={false}
            className="inline-flex min-h-[44px] items-center rounded-[10px] px-[14px] py-[10px] font-bold text-white/90 no-underline transition-colors hover:bg-white/15 hover:text-white"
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

      {/* Swaying festival bunting draped across the sky */}
      <div className="relative z-10">
        <BuntingGarland />
      </div>

      {/* Hero typography & primary action bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-end px-5 pb-14 pt-12 text-white sm:px-10">
        {badge && (
          <p className="rise m-0 inline-flex items-center gap-2 self-start rounded-full bg-secondary px-[14px] py-[6px] text-base font-bold text-text-dark">
            <svg
              className="ic"
              viewBox="0 0 24 24"
              aria-hidden="true"
              style={{ width: 18, height: 18 }}
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            <span>{badge}</span>
          </p>
        )}

        <h1
          id="titre"
          className="disp rise mt-[14px] max-w-[14ch] text-[44px] font-extrabold leading-[0.98] text-white sm:text-[62px] lg:text-[76px]"
          style={{ animationDelay: "0.08s" }}
        >
          {title}
        </h1>

        {description && (
          <p
            className="rise mt-[14px] max-w-[46ch] text-[19px] leading-snug text-white/95 sm:text-[22px]"
            style={{ animationDelay: "0.16s" }}
          >
            {description}
          </p>
        )}

        <div
          className="rise mt-6 flex flex-wrap gap-3"
          style={{ animationDelay: "0.24s" }}
        >
          {hasMap && (
            <a
              href="#plan"
              className="btn-or inline-flex min-h-[56px] items-center gap-[10px] rounded-[14px] bg-secondary px-[26px] font-bold text-text-dark no-underline hover:text-text-dark"
            >
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
              </svg>
              <span>{dict.fair.seeMapCta}</span>
            </a>
          )}

          {fair.entry_fee !== null && fair.status !== "archived" && (
            <Link
              href={`${base}/book`}
              className="btn-or inline-flex min-h-[56px] items-center gap-[10px] rounded-[14px] bg-secondary px-[24px] font-bold text-text-dark no-underline hover:text-text-dark"
            >
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 1 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 1 0 0-4V9z" />
              </svg>
              <span>{dict.fair.book}</span>
            </Link>
          )}

          {fair.registrations_open && (
            <Link
              href={`${base}/register`}
              className="inline-flex min-h-[56px] items-center gap-[10px] rounded-[14px] border-2 border-white px-6 font-bold text-white no-underline transition-colors hover:bg-white/15 hover:text-white"
            >
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 9l9-5 9 5v11H3V9z" />
                <path d="M9 20v-7h6v7" />
              </svg>
              <span>{dict.fair.register}</span>
            </Link>
          )}

          <Link
            href={`/${locale}/dashboard`}
            prefetch={false}
            className="inline-flex min-h-[56px] items-center gap-[10px] rounded-[14px] border-2 border-white px-6 font-bold text-white no-underline transition-colors hover:bg-white/15 hover:text-white"
          >
            <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 20s-8-4.6-8-10.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.8C20 15.4 12 20 12 20z" />
            </svg>
            <span>{dict.fair.volunteerCta}</span>
          </Link>

          {fair.status !== "archived" && (
            <Link
              href={`${base}/partner`}
              className="inline-flex min-h-[56px] items-center gap-[10px] rounded-[14px] border-2 border-white/75 px-5 font-bold text-white no-underline transition-colors hover:bg-white/15 hover:text-white"
            >
              <span>{dict.fair.partner}</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
