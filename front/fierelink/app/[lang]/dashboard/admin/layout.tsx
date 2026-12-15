import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { FairNav } from "@/components/dashboard/fair-nav";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { requireUser } from "@/lib/session";

/** Only platform administrators see this area; anyone else gets a plain "not found". */
async function AdminGate({ children }: { children: React.ReactNode }) {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.admin;
  const { user } = await requireUser(locale);
  if (!user.is_platform_admin) notFound();
  const base = `/${locale}/dashboard/admin`;
  return (
    <>
      <BackLink href={`/${locale}/dashboard`}>{dict.dashboard.backToDashboard}</BackLink>
      <h1 className="mb-6 text-3xl font-bold text-text-dark">{t.title}</h1>
      <FairNav
        label={t.navLabel}
        items={[
          { href: base, label: t.navOrganizations, exact: true },
          { href: `${base}/users`, label: t.navUsers },
          { href: `${base}/fairs`, label: t.navFairs },
        ]}
      />
      {children}
    </>
  );
}

export default async function AdminLayout({ children }: LayoutProps<"/[lang]/dashboard/admin">) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
