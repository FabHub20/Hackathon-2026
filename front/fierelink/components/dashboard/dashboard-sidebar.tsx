"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useId, useState } from "react";

import type { DashboardFairNavItem } from "@/lib/dashboard-nav-data";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type SidebarItem = {
  href: string;
  label: string;
  exact?: boolean;
  icon: ReactNode;
};

type SidebarGroup = {
  heading: string;
  items: SidebarItem[];
};

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
  className: "shrink-0",
};

/**
 * Left sidebar: Accueil and the four everyday fair modules stay visible; every other module and
 * account utility sits behind a « more actions » toggle so the main list stays short.
 */
export function DashboardSidebar({
  locale,
  dict,
  activeFair,
  isPlatformAdmin,
  onNavigate,
  logoutSlot,
}: {
  locale: Locale;
  dict: Dictionary;
  activeFair?: DashboardFairNavItem;
  isPlatformAdmin: boolean;
  onNavigate?: () => void;
  logoutSlot?: ReactNode;
}) {
  const pathname = usePathname();
  const dashBase = `/${locale}/dashboard`;
  const fairBase = activeFair ? `${dashBase}/fairs/${activeFair.id}` : null;

  function isActive(href: string, exact = false) {
    return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  }

  const primaryItems: SidebarItem[] = fairBase
    ? [
        {
          href: `${fairBase}/settings`,
          label: dict.dashboard.navSettings,
          icon: (
            <svg {...iconProps}>
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
          ),
        },
        {
          href: `${fairBase}/map`,
          label: dict.dashboard.navMap,
          icon: (
            <svg {...iconProps}>
              <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
            </svg>
          ),
        },
        {
          href: `${fairBase}/volunteers`,
          label: dict.volunteers.navVolunteers,
          icon: (
            <svg {...iconProps}>
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          ),
        },
        {
          href: `${fairBase}/communication`,
          label: dict.dashboard.navCommunication,
          icon: (
            <svg {...iconProps}>
              <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" />
              <path d="M16 9a5 5 0 0 1 0 6" />
              <path d="M19 6a9 9 0 0 1 0 12" />
            </svg>
          ),
        },
      ]
    : [];

  const moreGroups: SidebarGroup[] = fairBase && activeFair
    ? [
        {
          heading: locale === "en" ? "PREPARE" : locale === "it" ? "PREPARARE" : "PRÉPARER",
          items: [
            {
              href: `${fairBase}/program`,
              label: dict.dashboard.navProgram,
              icon: (
                <svg {...iconProps}>
                  <rect x="3" y="5" width="18" height="16" rx="2" />
                  <path d="M3 10h18M8 3v4M16 3v4" />
                </svg>
              ),
            },
          ],
        },
        {
          heading: locale === "en" ? "TEAM" : locale === "it" ? "SQUADRA" : "ÉQUIPE",
          items: [
            {
              href: `${fairBase}/shifts`,
              label: dict.volunteers.navShifts,
              icon: (
                <svg {...iconProps}>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              ),
            },
            {
              href: `${fairBase}/tasks`,
              label: dict.volunteers.navTasks,
              icon: (
                <svg {...iconProps}>
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <path d="m8.5 12 2.5 2.5 4.5-5" />
                </svg>
              ),
            },
          ],
        },
        {
          heading:
            locale === "en"
              ? "PARTNERS & BUDGET"
              : locale === "it"
                ? "PARTNER E BUDGET"
                : "PARTENAIRES ET ARGENT",
          items: [
            {
              href: `${fairBase}/exhibitors`,
              label: dict.dashboard.navExhibitors,
              icon: (
                <svg {...iconProps}>
                  <path d="M3 9l2-5h14l2 5v2a2 2 0 0 1-2 2h-1v7H6v-7H5a2 2 0 0 1-2-2V9Z" />
                </svg>
              ),
            },
            {
              href: `${fairBase}/partners`,
              label: dict.dashboard.navPartners,
              icon: (
                <svg {...iconProps}>
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              ),
            },
            {
              href: `${fairBase}/orders`,
              label: dict.orders.nav,
              icon: (
                <svg {...iconProps}>
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="18" cy="20" r="1.5" />
                  <path d="M2 3h3l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 7H6" />
                </svg>
              ),
            },
            {
              href: `${dashBase}/organizations/${activeFair.organizationId}/grants`,
              label: dict.organization.navGrants,
              icon: (
                <svg {...iconProps}>
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="8" y1="13" x2="16" y2="13" />
                  <line x1="8" y1="17" x2="13" y2="17" />
                </svg>
              ),
            },
            {
              href: `${fairBase}/report`,
              label: dict.report.nav,
              icon: (
                <svg {...iconProps}>
                  <path d="M3 3v18h18" />
                  <path d="M7 14l4-4 3 3 5-6" />
                </svg>
              ),
            },
            {
              href: `${fairBase}/bookings`,
              label: dict.dashboard.navBookings,
              icon: (
                <svg {...iconProps}>
                  <path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 1 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 1 0 0-4V9z" />
                </svg>
              ),
            },
          ],
        },
        {
          heading:
            locale === "en" ? "COMMUNICATE" : locale === "it" ? "COMUNICARE" : "COMMUNIQUER",
          items: [
            {
              href: `${fairBase}/surveys`,
              label: dict.dashboard.navSurveys,
              icon: (
                <svg {...iconProps}>
                  <line x1="6" y1="20" x2="6" y2="14" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="18" y1="20" x2="18" y2="10" />
                </svg>
              ),
            },
            {
              href: `${fairBase}/assistant`,
              label: dict.assistant.nav,
              icon: (
                <svg {...iconProps}>
                  <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
                </svg>
              ),
            },
          ],
        },
      ]
    : [];

  const homeHref = fairBase && pathname.startsWith(fairBase) ? fairBase : dashBase;
  const homeActive = isActive(homeHref, true);
  const accountHrefs = [`${dashBase}/my-shifts`, `${dashBase}/admin`];
  // The extra actions stay expanded while the current page lives inside them, unless the user chose otherwise.
  const hiddenPageActive =
    moreGroups.some((group) => group.items.some((item) => isActive(item.href, item.exact))) ||
    accountHrefs.some((href) => isActive(href));
  const [moreToggled, setMoreToggled] = useState<boolean | null>(null);
  const moreOpen = moreToggled ?? hiddenPageActive;
  const morePanelId = useId();

  function renderItems(items: SidebarItem[]) {
    return (
      <ul className="space-y-0.5">
        {items.map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "flex min-h-[44px] items-center gap-3 rounded-[12px] bg-primary px-3.5 py-2 text-[15px] font-bold text-white no-underline hover:text-white"
                    : "flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 py-2 text-[15px] font-semibold text-text-dark no-underline transition-colors hover:bg-violet-soft hover:text-primary"
                }
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <nav aria-label={dict.dashboard.fairNavLabel} className="flex h-full flex-col gap-1">
      {/* Primary violet « Accueil » pill matching Screenshot 4 */}
      <Link
        href={homeHref}
        onClick={onNavigate}
        aria-current={homeActive ? "page" : undefined}
        className={
          homeActive
            ? "inline-flex min-h-[46px] items-center gap-3 rounded-[12px] bg-primary px-3.5 py-2.5 text-base font-bold text-white no-underline hover:text-white"
            : "inline-flex min-h-[46px] items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-base font-bold text-text-dark no-underline hover:bg-violet-soft hover:text-primary"
        }
      >
        <svg {...iconProps}>
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" />
        </svg>
        <span>{dict.layout.home}</span>
      </Link>

      {primaryItems.length > 0 && renderItems(primaryItems)}

      <div className="mt-6 space-y-1 border-t border-track pt-4">
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls={morePanelId}
          onClick={() => setMoreToggled(!moreOpen)}
          className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-[12px] border-2 border-primary px-3.5 py-2 text-left text-[15px] font-bold text-primary transition-colors hover:bg-violet-soft"
        >
          <svg {...iconProps}>
            {moreOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
          </svg>
          <span>{moreOpen ? dict.dashboard.navLessActions : dict.dashboard.navMoreActions}</span>
        </button>

        <div id={morePanelId} hidden={!moreOpen}>
          {moreGroups.map((group) => (
            <div key={group.heading} className="mt-4">
              <p className="mb-1.5 px-3.5 text-[11px] font-extrabold uppercase tracking-wider text-primary">
                {group.heading}
              </p>
              {renderItems(group.items)}
            </div>
          ))}

          <div className="mt-4 space-y-1 border-t border-track pt-4">
            <Link
              href={`${dashBase}/my-shifts`}
              onClick={onNavigate}
              aria-current={isActive(`${dashBase}/my-shifts`) ? "page" : undefined}
              className={
                isActive(`${dashBase}/my-shifts`)
                  ? "flex min-h-[44px] items-center gap-3 rounded-[12px] bg-primary px-3.5 py-2 text-[15px] font-bold text-white no-underline"
                  : "flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 py-2 text-[15px] font-semibold text-text-dark no-underline hover:bg-violet-soft hover:text-primary"
              }
            >
              <svg {...iconProps}>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              <span className="truncate">{dict.volunteers.myShiftsLink}</span>
            </Link>

            {isPlatformAdmin && (
              <Link
                href={`${dashBase}/admin`}
                onClick={onNavigate}
                aria-current={isActive(`${dashBase}/admin`) ? "page" : undefined}
                className={
                  isActive(`${dashBase}/admin`)
                    ? "flex min-h-[44px] items-center gap-3 rounded-[12px] bg-primary px-3.5 py-2 text-[15px] font-bold text-white no-underline"
                    : "flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 py-2 text-[15px] font-semibold text-text-dark no-underline hover:bg-violet-soft hover:text-primary"
                }
              >
                <svg {...iconProps}>
                  <path d="M12 3 4 7v6c0 5 3.5 7.5 8 8 4.5-.5 8-3 8-8V7l-8-4z" />
                </svg>
                <span className="truncate">{dict.admin.open}</span>
              </Link>
            )}

            {activeFair && activeFair.status !== "draft" && (
              <Link
                href={`/${locale}/fairs/${activeFair.slug}`}
                onClick={onNavigate}
                className="flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 py-2 text-[15px] font-semibold text-primary no-underline hover:bg-secondary-light"
              >
                <svg {...iconProps}>
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                <span className="truncate">{dict.dashboard.viewPublicPage}</span>
              </Link>
            )}
          </div>
        </div>

        {logoutSlot && <div className="pt-2">{logoutSlot}</div>}
      </div>
    </nav>
  );
}
