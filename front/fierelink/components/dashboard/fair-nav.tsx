"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type FairNavItem = {
  href: string;
  label: string;
  exact?: boolean;
  /** Core pitch-workflow modules are shown prominently in the primary row. */
  primary?: boolean;
};

/**
 * Tactile fair module navigation: highlights the core pitch flow
 * (Overview -> Prepare -> Map -> Exhibitors -> Program -> Volunteers)
 * while keeping all secondary management links accessible below.
 */
export function FairNav({
  label,
  moreLabel,
  items,
}: {
  label: string;
  moreLabel?: string;
  items: FairNavItem[];
}) {
  const pathname = usePathname();
  const hasGroups = items.some((item) => item.primary);
  const primaryItems = hasGroups ? items.filter((item) => item.primary) : items;
  const secondaryItems = hasGroups ? items.filter((item) => !item.primary) : [];

  function isActive(item: FairNavItem) {
    return item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  return (
    <nav aria-label={label} className="mb-8 space-y-4">
      <ul className="flex flex-wrap gap-2.5">
        {primaryItems.map((item) => {
          const active = isActive(item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "inline-flex min-h-[52px] items-center rounded-[14px] bg-primary px-5 py-2.5 text-lg font-bold text-white shadow-[0_6px_16px_rgba(90,51,120,0.28)] no-underline"
                    : "inline-flex min-h-[52px] items-center rounded-[14px] border border-track bg-bg-main px-5 py-2.5 text-lg font-bold text-text-dark shadow-[0_4px_12px_rgba(60,30,10,0.06)] no-underline transition-transform hover:-translate-y-0.5 hover:bg-violet-soft hover:text-primary"
                }
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>

      {secondaryItems.length > 0 && (
        <div className="tactile-card bg-bg-main p-4">
          {moreLabel && (
            <p className="mb-3 text-sm font-extrabold uppercase tracking-wide text-primary">
              {moreLabel}
            </p>
          )}
          <ul className="flex flex-wrap gap-2">
            {secondaryItems.map((item) => {
              const active = isActive(item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "inline-flex min-h-[48px] items-center rounded-[12px] bg-secondary px-4 py-2 text-base font-bold text-text-dark no-underline"
                        : "inline-flex min-h-[48px] items-center rounded-[12px] border border-track bg-bg-surface px-4 py-2 text-base font-bold text-text-dark no-underline hover:border-primary hover:bg-violet-soft hover:text-primary"
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </nav>
  );
}
