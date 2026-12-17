"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, Suspense, useState } from "react";

import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { TextSizeQuickBar } from "@/components/dashboard/text-size-quick-bar";
import { VolunteerAlertsWatcher } from "@/components/dashboard/volunteer-alerts-watcher";
import { LanguageLinks, LanguageSwitcher } from "@/components/language-switcher";
import { LegalLinks } from "@/components/legal-links";
import { BrandLogo } from "@/components/ui/brand-logo";
import type { DashboardFairNavItem } from "@/lib/dashboard-nav-data";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

const FAIR_ID_RE = /^\/[a-z]{2}\/dashboard\/fairs\/([0-9a-f-]{8,})/i;

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Organizer Dashboard App Shell matching the FiereLink dashboard mockup:
 * crisp white top bar (Logo, Fair switcher, Texte A/A+/A++, Confort & Vue, Flags, Profile pill),
 * categorized left sidebar on desktop (drawer on mobile), and warm #FBF7F1 workspace.
 */
export function DashboardAppShell({
  locale,
  dict,
  userName,
  roleLabel,
  isPlatformAdmin,
  fairs,
  logoutSlot,
  children,
}: {
  locale: Locale;
  dict: Dictionary;
  userName: string;
  roleLabel: string;
  isPlatformAdmin: boolean;
  fairs: DashboardFairNavItem[];
  logoutSlot: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const match = FAIR_ID_RE.exec(pathname);
  const routeFairId = match?.[1];
  const activeFair = fairs.find((f) => f.id === routeFairId) ?? fairs[0];
  const selectValue = routeFairId ?? "__overview__";

  function handleFairChange(value: string) {
    if (value === "__overview__") {
      router.push(`/${locale}/dashboard`);
    } else {
      router.push(`/${locale}/dashboard/fairs/${value}`);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg-surface">
      {/* White Top Application Bar (matches Screenshot 2) */}
      <header className="sticky top-0 z-[450] border-b border-track bg-bg-main print:hidden">
        <div className="flex min-h-[68px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            {/* Mobile drawer button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={dict.dashboard.fairNavLabel}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] border border-track bg-bg-surface px-3 text-sm font-bold text-primary lg:hidden"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
              <span>Menu</span>
            </button>

            <Link
              href={`/${locale}`}
              className="inline-flex min-h-[44px] items-center no-underline hover:opacity-90"
            >
              <BrandLogo title={dict.meta.title} />
            </Link>

            {fairs.length > 0 && (
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-text-body">
                <span className="hidden sm:inline">
                  {locale === "en" ? "Fair:" : locale === "it" ? "Fiera:" : "Foire :"}
                </span>
                <select
                  aria-label={dict.dashboard.fairs}
                  value={selectValue}
                  onChange={(event) => handleFairChange(event.target.value)}
                  className="min-h-[42px] max-w-[240px] cursor-pointer rounded-[10px] border border-track bg-bg-main px-3 py-1.5 text-sm font-bold text-text-dark hover:border-primary"
                >
                  <option value="__overview__">{dict.dashboard.title}</option>
                  {fairs.map((fair) => (
                    <option key={fair.id} value={fair.id}>
                      {fair.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <TextSizeQuickBar label={locale === "en" ? "Text" : locale === "it" ? "Testo" : "Texte"} />
            <Suspense
              fallback={<LanguageLinks label={dict.layout.language} current={locale} tone="light" />}
            >
              <LanguageSwitcher label={dict.layout.language} current={locale} tone="light" />
            </Suspense>
            <Link
              href={`/${locale}/dashboard/me`}
              className="inline-flex min-h-[52px] max-w-full items-center gap-2.5 rounded-full border border-track bg-bg-surface py-1 pl-1.5 pr-3.5 text-sm font-bold text-text-dark no-underline hover:border-primary hover:bg-violet-soft"
            >
              <span
                aria-hidden="true"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary-light text-xs font-extrabold text-primary"
              >
                {initialsOf(userName)}
              </span>
              <span className="min-w-0 max-w-[16rem] leading-snug">
                <span className="block truncate">{userName}</span>
                <span className="block break-words text-primary">{roleLabel}</span>
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Body: Left Categorized Sidebar + Warm Workspace */}
      <div className="flex flex-1">
        {/* Desktop permanent left sidebar */}
        <aside className="hidden w-[256px] shrink-0 border-r border-track bg-bg-main p-4 lg:block print:hidden">
          <div className="sticky top-[84px] max-h-[calc(100dvh-100px)] overflow-y-auto pr-1">
            <DashboardSidebar
              locale={locale}
              dict={dict}
              activeFair={activeFair}
              isPlatformAdmin={isPlatformAdmin}
              logoutSlot={logoutSlot}
            />
          </div>
        </aside>

        {/* Mobile slide-over drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-[550] flex bg-black/50 lg:hidden print:hidden"
            onClick={(event) => {
              if (event.target === event.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <aside className="h-full w-[280px] max-w-[85vw] overflow-y-auto bg-bg-main p-4 shadow-xl">
              <div className="mb-4 flex items-center justify-between border-b border-track pb-3">
                <BrandLogo title={dict.meta.title} />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-track px-3 text-sm font-bold text-text-dark"
                >
                  ✕
                </button>
              </div>
              <DashboardSidebar
                locale={locale}
                dict={dict}
                activeFair={activeFair}
                isPlatformAdmin={isPlatformAdmin}
                onNavigate={() => setMobileMenuOpen(false)}
                logoutSlot={logoutSlot}
              />
            </aside>
          </div>
        )}

        {/* Main Dashboard Workspace */}
        <div className="min-w-0 flex-1 px-5 py-7 pb-24 sm:px-8 sm:py-8 md:pb-12">
          <div className="mx-auto max-w-[1160px]">
            <VolunteerAlertsWatcher locale={locale} />
            {children}
            <footer className="mt-14 border-t border-track pt-4 text-base print:hidden">
              <LegalLinks locale={locale} dict={dict} />
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
