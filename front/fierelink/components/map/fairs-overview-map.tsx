"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, Suspense, useMemo, useState } from "react";

import { StatusBadge } from "@/components/dashboard/shell";
import { FairCard, FairDates } from "@/components/fair-card";
import { MobileHomeSheet } from "@/components/home/mobile-home-sheet";
import { LanguageLinks, LanguageSwitcher } from "@/components/language-switcher";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button, ButtonLink } from "@/components/ui/button";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";

import type { MapFairMarker } from "./osm-canvas";

const OsmCanvas = dynamic(() => import("./osm-canvas").then((mod) => mod.OsmCanvas), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-bg-surface text-lg font-bold text-primary">
      Chargement de la carte de Corse…
    </div>
  ),
});

const CORSICA_OVERVIEW: [number, number] = [42.15, 9.1];
const FALLBACK_THUMBS = [
  "/images/fairs/vezzani-fete.jpg",
  "/images/fairs/aregno.jpg",
  "/images/fairs/francardo.jpg",
] as const;

function fairCenter(fair: Schemas["PublicFairSummary"]): [number, number] | null {
  const coords = fair.sites
    .map((s) =>
      s.latitude !== null && s.longitude !== null
        ? ([Number(s.latitude), Number(s.longitude)] as [number, number])
        : null,
    )
    .filter((c): c is [number, number] => c !== null && !Number.isNaN(c[0]) && !Number.isNaN(c[1]));
  if (coords.length === 0) return null;
  const lat = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;
  const lng = coords.reduce((sum, c) => sum + c[1], 0) / coords.length;
  return [lat, lng];
}

function shortMarkerLabel(fair: Schemas["PublicFairSummary"], locale: Locale): string {
  const site = fair.sites[0]?.name?.trim();
  if (site) return site.charAt(0).toUpperCase() + site.slice(1).toLowerCase();
  return localized(fair.name, locale);
}

/**
 * Responsive Home Map + Search experience:
 * - Mobile (< md): Native PWA layout matching the mobile mockup (FiereLink + Carte/Liste toggle,
 *   floating search bar, circular pennant map pins, and bottom snap-carousel sheet).
 * - Desktop (>= md): Full-bleed Corsica map with festival header + bunting, search bar, circular pins,
 *   floating preview card, followed by the full fairs grid & Corsica photo gallery.
 */
export function FairsOverviewMap({
  fairs,
  locale,
  dict,
  headerSlot,
  desktopBelowSlot,
  mobileListFooterSlot,
}: {
  fairs: Schemas["PublicFairSummary"][];
  locale: Locale;
  dict: Dictionary;
  headerSlot?: ReactNode;
  desktopBelowSlot?: ReactNode;
  mobileListFooterSlot?: ReactNode;
}) {
  const router = useRouter();
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const [query, setQuery] = useState("");
  const [selectedSlug, setSelectedSlug] = useState<string>(fairs[0]?.slug ?? "");
  const [focusCenter, setFocusCenter] = useState<[number, number] | undefined>(undefined);

  const filteredFairs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return fairs;
    return fairs.filter((fair) => {
      const name = localized(fair.name, locale).toLowerCase();
      const sites = fair.sites.map((s) => `${s.name} ${s.address ?? ""}`.toLowerCase()).join(" ");
      const org = fair.organization_name.toLowerCase();
      return name.includes(q) || sites.includes(q) || org.includes(q);
    });
  }, [fairs, locale, query]);

  const selectedIndex = Math.max(
    0,
    filteredFairs.findIndex((f) => f.slug === selectedSlug),
  );
  const selectedFair = filteredFairs[selectedIndex] ?? filteredFairs[0];

  const markers = useMemo<MapFairMarker[]>(() => {
    const list: MapFairMarker[] = [];
    for (const fair of filteredFairs) {
      const center = fairCenter(fair);
      if (!center) continue;
      list.push({
        slug: fair.slug,
        label: shortMarkerLabel(fair, locale),
        position: center,
        isCurrent: fair.slug === selectedFair?.slug,
      });
    }
    return list;
  }, [filteredFairs, locale, selectedFair?.slug]);

  function selectBySlug(slug: string, navigate = false) {
    setSelectedSlug(slug);
    const target = fairs.find((f) => f.slug === slug);
    const c = target ? fairCenter(target) : null;
    if (c) setFocusCenter(c);
    if (navigate) router.push(`/${locale}/fairs/${slug}`);
  }

  function stepFair(delta: number) {
    if (filteredFairs.length <= 1) return;
    const nextIndex = (selectedIndex + delta + filteredFairs.length) % filteredFairs.length;
    const next = filteredFairs[nextIndex];
    if (next) selectBySlug(next.slug);
  }

  const thumbUrl = selectedFair?.has_cover_image
    ? `/api/fairs/${selectedFair.slug}/cover`
    : FALLBACK_THUMBS[selectedIndex % FALLBACK_THUMBS.length];

  return (
    <>
      <section
        id="carte"
        aria-label={dict.home.mapTitle}
        className={`relative w-full ${
          mobileView === "map"
            ? "flex h-[calc(100dvh-58px)] flex-col overflow-hidden md:block md:h-auto md:overflow-visible"
            : "flex min-h-[calc(100dvh-58px)] flex-col md:block md:min-h-0"
        }`}
      >
        {/* MOBILE (< md): Compact warm cream app header matching Screenshot 2 */}
        <header className="relative z-[460] shrink-0 bg-bg-surface px-4 pb-3 pt-3 md:hidden">
          <div className="flex items-center justify-between gap-2">
            <Link
              href={`/${locale}`}
              className="inline-flex min-h-[44px] items-center text-primary no-underline"
            >
              <BrandLogo title={dict.meta.title} />
            </Link>

            <div
              role="group"
              aria-label={dict.home.mapTitle}
              className="inline-flex items-center gap-1 rounded-[14px] bg-[#EFE6D8] p-1"
            >
              <button
                type="button"
                aria-pressed={mobileView === "map"}
                onClick={() => setMobileView("map")}
                className={
                  mobileView === "map"
                    ? "min-h-[38px] cursor-pointer rounded-[10px] bg-bg-main px-3.5 text-sm font-extrabold text-primary shadow-xs"
                    : "min-h-[38px] cursor-pointer rounded-[10px] bg-transparent px-3.5 text-sm font-bold text-text-dark"
                }
              >
                {dict.home.viewMap}
              </button>
              <button
                type="button"
                aria-pressed={mobileView === "list"}
                onClick={() => setMobileView("list")}
                className={
                  mobileView === "list"
                    ? "min-h-[38px] cursor-pointer rounded-[10px] bg-bg-main px-3.5 text-sm font-extrabold text-primary shadow-xs"
                    : "min-h-[38px] cursor-pointer rounded-[10px] bg-transparent px-3.5 text-sm font-bold text-text-dark"
                }
              >
                {dict.home.viewList}
              </button>
            </div>
          </div>

          {/* Floating white rounded search pill */}
          <div className="mt-2.5 flex items-center gap-2 rounded-full border border-track bg-bg-main px-3.5 py-1 shadow-[0_6px_18px_rgba(60,30,10,0.08)]">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0 text-primary"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={dict.home.searchLabel}
              placeholder={dict.home.searchPlaceholder}
              className="min-h-[40px] w-full border-0 bg-transparent text-base text-text-dark outline-none placeholder:text-text-body/65"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={dict.home.clearSearch}
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-bg-surface text-sm font-bold text-text-dark"
              >
                ✕
              </button>
            )}
          </div>
        </header>

        {/* DESKTOP (>= md): Full-bleed festival header + bunting */}
        {headerSlot}

        {/* Map Canvas: visible in mobile "map" mode and always on desktop */}
        <div
          className={`relative w-full ${
            mobileView === "list"
              ? "hidden md:block md:h-[72dvh] md:min-h-[560px]"
              : "min-h-0 flex-1 md:h-[72dvh] md:min-h-[560px]"
          }`}
        >
          {/* Soft cream top mist fading smoothly from the mobile search bar into the map */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-[410] h-8 md:hidden"
            style={{
              background: "linear-gradient(180deg, #FBF7F1 0%, rgba(251,247,241,0) 100%)",
            }}
          />

          {/* Mobile compact Comfort & Language pills tucked neatly top-left below mist */}
          <div className="absolute left-3 top-2 z-[440] flex items-center gap-1.5 md:hidden">
            <Suspense
              fallback={<LanguageLinks label={dict.layout.language} current={locale} tone="light" />}
            >
              <LanguageSwitcher label={dict.layout.language} current={locale} tone="light" />
            </Suspense>
          </div>

          {/* Desktop floating search pill below the bunting */}
          <div className="pointer-events-none absolute inset-x-0 top-[122px] z-[440] hidden justify-center px-6 md:flex">
            <div className="pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-full border border-track bg-bg-main/95 px-4 py-1 shadow-[0_10px_28px_rgba(40,18,58,0.2)]">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0 text-primary"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={dict.home.searchLabel}
                placeholder={dict.home.searchPlaceholder}
                className="min-h-[42px] w-full border-0 bg-transparent text-base text-text-dark outline-none placeholder:text-text-body/65"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={dict.home.clearSearch}
                  className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-bg-surface text-sm font-bold text-text-dark"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <OsmCanvas
            ariaLabel={dict.home.mapTitle}
            center={focusCenter ?? CORSICA_OVERVIEW}
            zoom={focusCenter ? 10 : 8}
            heightClass="h-full border-0 rounded-none"
            fairs={markers}
            enableZoomLod
            onSelectFair={(slug) => selectBySlug(slug, slug === selectedFair?.slug)}
            // Zooming only highlights the fair; opening its page stays an explicit click.
            onZoomIntoFair={(slug) => setSelectedSlug(slug)}
          />

          {/* Desktop subtle golden badge */}
          <div className="pointer-events-none absolute right-10 top-[128px] z-[410] hidden lg:block">
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-1.5 text-base font-bold text-text-dark shadow-[0_8px_20px_rgba(40,18,58,0.22)]">
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
                <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              <span>{dict.home.currentFairs}</span>
            </span>
          </div>
        </div>

        {/* MOBILE (< md) "Carte" mode: Native snap-carousel bottom sheet (Screenshot 2) */}
        {mobileView === "map" && (
          <MobileHomeSheet
            fairs={filteredFairs}
            selectedSlug={selectedFair?.slug ?? ""}
            locale={locale}
            dict={dict}
          />
        )}

        {/* MOBILE (< md) "Liste" mode: Full scrollable cards list + footer */}
        {mobileView === "list" && (
          <div className="flex-1 bg-bg-surface px-4 pb-20 pt-3 md:hidden">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h1 className="disp m-0 text-2xl font-extrabold text-text-dark">
                {filteredFairs.length === 1
                  ? dict.home.upcomingCountOne
                  : fill(dict.home.upcomingCount, { count: filteredFairs.length })}
              </h1>
              <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                <Suspense
                  fallback={
                    <LanguageLinks label={dict.layout.language} current={locale} tone="light" />
                  }
                >
                  <LanguageSwitcher label={dict.layout.language} current={locale} tone="light" />
                </Suspense>
              </div>
            </div>

            {filteredFairs.length === 0 ? (
              <p className="rounded-[20px] bg-bg-main p-6 text-base font-semibold text-text-body shadow-sm">
                {dict.home.noSearchResults}
              </p>
            ) : (
              <ul className="space-y-4">
                {filteredFairs.map((fair, index) => (
                  <li key={fair.slug}>
                    <FairCard fair={fair} locale={locale} dict={dict} index={index} />
                  </li>
                ))}
              </ul>
            )}

            {mobileListFooterSlot}
          </div>
        )}

        {/* DESKTOP (>= md): Floating warm white preview card overlapping bottom of map */}
        {selectedFair && (
          <div className="relative z-[420] mx-auto -mt-20 hidden max-w-[1280px] px-10 md:block">
            <div
              aria-live="polite"
              className="rise flex items-center gap-5 rounded-[22px] bg-bg-main p-6 shadow-[0_14px_36px_rgba(40,18,58,0.18)]"
            >
              <div
                role="img"
                aria-label={localized(selectedFair.name, locale)}
                className="h-36 w-44 shrink-0 rounded-[16px] bg-primary bg-cover bg-center"
                style={{ backgroundImage: `url("${thumbUrl}")` }}
              />

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="disp m-0 text-[32px] font-extrabold leading-[1.08] text-text-dark">
                    {localized(selectedFair.name, locale)}
                  </h2>
                  <StatusBadge tone={selectedFair.status === "live" ? "success" : "primary"}>
                    {dict.enums.fairStatus[selectedFair.status]}
                  </StatusBadge>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-2 text-[15px] font-bold">
                  <span className="inline-flex items-center gap-1.5 rounded-[12px] bg-violet-soft px-3 py-1 text-primary">
                    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 17, height: 17 }}>
                      <rect x="3" y="5" width="18" height="16" rx="2" />
                      <path d="M3 10h18M8 3v4M16 3v4" />
                    </svg>
                    <FairDates
                      start={selectedFair.start_date}
                      end={selectedFair.end_date}
                      locale={locale}
                      template={dict.common.dateRange}
                    />
                  </span>
                  {selectedFair.sites.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-[12px] bg-terra-soft px-3 py-1 text-terra-dark">
                      <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 17, height: 17 }}>
                        <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                        <circle cx="12" cy="10" r="2.5" />
                      </svg>
                      <span>{selectedFair.sites.map((s) => s.name).join(" · ")}</span>
                    </span>
                  )}
                </div>

                <p className="mt-2 text-[16px] text-text-body">
                  {fill(dict.home.organizedBy, { name: selectedFair.organization_name })}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <ButtonLink href={`/${locale}/fairs/${selectedFair.slug}`} variant="accent">
                    <span>{dict.home.learnMore}</span>
                    <span aria-hidden="true">→</span>
                  </ButtonLink>

                  {filteredFairs.length > 1 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="secondary" onClick={() => stepFair(-1)}>
                        <span aria-hidden="true">←</span>
                        <span>{dict.home.previousFair}</span>
                      </Button>
                      <span className="rounded-[12px] bg-tabs-bg px-3.5 py-2.5 text-base font-bold text-text-dark">
                        {selectedIndex + 1} / {filteredFairs.length}
                      </span>
                      <Button type="button" variant="secondary" onClick={() => stepFair(1)}>
                        <span>{dict.home.nextFair}</span>
                        <span aria-hidden="true">→</span>
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Desktop below-map content (hidden on mobile "Carte" so mobile stays a crisp 100dvh PWA map!) */}
      <div className="hidden md:block">{desktopBelowSlot}</div>
    </>
  );
}
