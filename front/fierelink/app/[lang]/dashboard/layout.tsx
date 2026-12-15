import { Suspense } from "react";

import { DashboardAppShell } from "@/components/dashboard/dashboard-app-shell";
import { loadDashboardContext } from "@/lib/dashboard-nav-data";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";

import { logout } from "./actions";

async function DashboardFrame({ children }: { children: React.ReactNode }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const { user, organizations, fairs } = await loadDashboardContext(locale);
  const isOrganizer =
    user.is_platform_admin || organizations.some((org) => org.role === "organizer");
  const roleLabel = isOrganizer
    ? dict.enums.memberRole.organizer
    : dict.enums.memberRole.volunteer;

  const logoutSlot = (
    <form action={logout.bind(null, locale)}>
      <button
        type="submit"
        className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-[12px] px-3.5 py-2 text-left text-[15px] font-semibold text-text-body hover:bg-danger-light hover:text-danger"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        <span>{dict.dashboard.logout}</span>
      </button>
    </form>
  );

  return (
    <DashboardAppShell
      locale={locale}
      dict={dict}
      userName={user.full_name}
      roleLabel={roleLabel}
      isPlatformAdmin={user.is_platform_admin}
      fairs={fairs}
      logoutSlot={logoutSlot}
    >
      {children}
    </DashboardAppShell>
  );
}

export default async function DashboardLayout({ children }: LayoutProps<"/[lang]/dashboard">) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="p-10 text-lg">{dict.common.loading}</p>}>
      <DashboardFrame>{children}</DashboardFrame>
    </Suspense>
  );
}
