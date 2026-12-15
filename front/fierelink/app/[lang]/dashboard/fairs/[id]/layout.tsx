import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { StatusBadge } from "@/components/dashboard/shell";
import { FairDates } from "@/components/fair-card";
import { api } from "@/lib/api/client";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

type Props = LayoutProps<"/[lang]/dashboard/fairs/[id]">;

async function FairHeader({ params }: { params: Props["params"] }) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.dashboard;
  const { headers } = await requireUser(locale);
  const fair = expectData(
    await api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: id } } }),
    locale,
  );
  const name = localized(fair.name, locale);

  return (
    // Compact fair context strip — all 15 fair modules live cleanly in the categorized left sidebar.
    <div className="mb-6 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href={`/${locale}/dashboard`}>{t.backToDashboard}</BackLink>
        <div className="mb-6 flex flex-wrap items-center gap-2.5">
          <StatusBadge tone={fair.status === "live" ? "success" : "primary"}>
            {dict.enums.fairStatus[fair.status]}
          </StatusBadge>
          <span className="inline-flex items-center rounded-full bg-violet-soft px-3.5 py-1 text-sm font-bold text-primary">
            <FairDates
              start={fair.start_date}
              end={fair.end_date}
              locale={locale}
              template={dict.common.dateRange}
            />
          </span>
        </div>
      </div>
      <h1 className="disp m-0 text-3xl font-extrabold text-text-dark sm:text-4xl">{name}</h1>
    </div>
  );
}

export default async function FairDashboardLayout({ children, params }: Props) {
  const dict = await getDictionary();
  return (
    <>
      <Suspense fallback={<p className="mb-6 text-lg">{dict.common.loading}</p>}>
        <FairHeader params={params} />
      </Suspense>
      {children}
    </>
  );
}
