"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type NavEntry = {
  href: string;
  label: string;
  icon: ReactNode;
  exact?: boolean;
};

const FAIR_PATH = /^\/[a-z]{2}\/dashboard\/fairs\/([0-9a-f-]{8,})/i;

/**
 * Sticky mobile bottom navigation bar (min 56px targets, icon + visible label).
 * Highlights the hackathon pitch flow inside a fair dashboard:
 * Préparer -> Bénévoles -> Programme -> Exposants.
 */
export function MobileBottomNav({
  locale,
  t,
}: {
  locale: Locale;
  t: Dictionary["layout"];
}) {
  const pathname = usePathname();
  const match = FAIR_PATH.exec(pathname);
  const fairId = match?.[1];

  const items: NavEntry[] = fairId
    ? [
        {
          href: `/${locale}/dashboard/fairs/${fairId}/settings`,
          label: t.navPitchPrepare,
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          ),
        },
        {
          href: `/${locale}/dashboard/fairs/${fairId}/shifts`,
          label: t.navPitchVolunteers,
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          ),
        },
        {
          href: `/${locale}/dashboard/fairs/${fairId}/program`,
          label: t.navPitchProgram,
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
          ),
        },
        {
          href: `/${locale}/dashboard/fairs/${fairId}/exhibitors`,
          label: t.navPitchExhibitors,
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M3 9l2-5h14l2 5v2a2 2 0 0 1-2 2h-1v7H6v-7H5a2 2 0 0 1-2-2V9Z" />
            </svg>
          ),
        },
      ]
    : [
        {
          href: `/${locale}`,
          label: t.home,
          exact: true,
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21 3 6" />
              <line x1="9" y1="3" x2="9" y2="18" />
              <line x1="15" y1="6" x2="15" y2="21" />
            </svg>
          ),
        },
        {
          href: `/${locale}/dashboard`,
          label: t.organizerSpace,
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
            </svg>
          ),
        },
      ];

  return (
    <nav
      aria-label={t.mobileNav}
      className="fixed inset-x-0 bottom-0 z-[500] border-t border-track bg-bg-main shadow-[0_-4px_18px_rgba(40,18,58,0.1)] md:hidden print:hidden"
    >
      <ul className="grid auto-cols-fr grid-flow-col">
        {items.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "flex min-h-[58px] flex-col items-center justify-center gap-1 bg-primary px-2 py-2 text-xs font-bold text-white no-underline"
                    : "flex min-h-[58px] flex-col items-center justify-center gap-1 bg-bg-main px-2 py-2 text-xs font-bold text-text-dark no-underline hover:bg-violet-soft"
                }
              >
                {item.icon}
                <span className="leading-tight">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
