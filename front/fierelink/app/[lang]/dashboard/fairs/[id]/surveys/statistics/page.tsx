import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { type Column, DataTable } from "@/components/dashboard/data-table";
import { DashboardSection, EmptyState } from "@/components/dashboard/shell";
import { PageTitle } from "@/components/page-title";
import { api } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/types";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatNumber, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/surveys/statistics">;
type Edition = Schemas["EditionStatistic"];

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).surveysAdmin.statisticsTitle };
}

async function Statistics({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.surveysAdmin;
  const { headers } = await requireUser(locale);
  const fair = expectData(
    await api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: id } } }),
    locale,
  );
  const statistics = expectData(
    await api.GET("/api/v1/organizations/{organization_id}/survey-statistics", {
      headers,
      params: { path: { organization_id: fair.organization_id } },
    }),
    locale,
  );
  const hidden = fill(t.suppressed, { min: statistics.min_answers });
  const fairColumn: Column<Edition> = {
    key: "fair",
    header: t.editionColumn,
    isRowHeader: true,
    cell: (row) => fill(t.edition, { name: localized(row.fair_name, locale), year: row.start_date.slice(0, 4) }),
  };
  const countColumn: Column<Edition> = {
    key: "answers",
    header: t.answerCountColumn,
    cell: (row) => row.answer_count,
  };

  /** Averages for rated questions; for choice questions, one column per answer across editions. */
  function detailColumns(series: Schemas["StatisticSeries"]): Column<Edition>[] {
    if (series.type === "scale_1_5" || series.type === "number") {
      return [
        {
          key: "average",
          header: series.type === "scale_1_5" ? t.averageColumn : t.averageNumberColumn,
          cell: (row) => (row.suppressed ? hidden : row.average ? formatNumber(row.average, locale) : ""),
        },
      ];
    }
    const labels = new Map<string, string>();
    for (const option of series.editions.flatMap((row) => row.options)) {
      if (!labels.has(option.code)) labels.set(option.code, option.label ? localized(option.label, locale) : option.code);
    }
    return [...labels].map(([code, label], index) => ({
      key: code,
      header: label,
      cell: (row) => {
        if (row.suppressed) return index === 0 ? hidden : "";
        const count = row.options.find((option) => option.code === code)?.count ?? 0;
        const percent = row.answer_count > 0 ? Math.round((count / row.answer_count) * 100) : 0;
        return fill(t.share, { count, percent });
      },
    }));
  }

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/surveys`}>{t.backToSurveys}</BackLink>
      <PageTitle level={2} intro={`${t.statisticsIntro} ${fill(t.minRule, { min: statistics.min_answers })}`}>
        {t.statisticsTitle}
      </PageTitle>
      {statistics.series.length === 0 ? (
        <EmptyState message={t.noStatistics} />
      ) : (
        statistics.series.map((series) => {
          const title = `${dict.enums.statKey[series.stat_key]} · ${localized(series.label, locale)}`;
          return (
            <DashboardSection level={3} key={series.stat_key} id={`stat-${series.stat_key}`} title={title}>
              <DataTable
                id={`table-${series.stat_key}`}
                caption={title}
                columns={[fairColumn, countColumn, ...detailColumns(series)]}
                rows={series.editions}
                rowKey={(row) => row.fair_id}
              />
            </DashboardSection>
          );
        })
      )}
    </>
  );
}

export default async function SurveyStatisticsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Statistics {...props} />
    </Suspense>
  );
}
