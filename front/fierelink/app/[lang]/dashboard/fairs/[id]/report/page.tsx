import type { Metadata } from "next";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import { DashboardSection, StatCard, StatGrid } from "@/components/dashboard/shell";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/types";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, formatNumber, formatShortDate, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/report">;

/** Accepts "12,5" as well as "12.5"; anything else falls back to the platform rate. */
function hourlyRate(value: string | string[] | undefined): string | undefined {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().replace(",", ".");
  return raw && /^\d{1,4}(\.\d{1,2})?$/.test(raw) ? raw : undefined;
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).report.title };
}

async function Report({ params, searchParams }: Props) {
  const [{ id }, query, locale, dict] = await Promise.all([params, searchParams, getLocale(), getDictionary()]);
  const t = dict.report;
  const { headers } = await requireUser(locale);
  const rate = hourlyRate(query.hourly_rate);
  const report = expectData(
    await api.GET("/api/v1/fairs/{fair_id}/grant-report", {
      headers,
      params: { path: { fair_id: id }, query: rate ? { hourly_rate: rate } : {} },
    }),
    locale,
  );
  const { fair, budget, volunteers, activity } = report;
  const money = (value: string | number) => formatMoney(value, locale);
  const count = (value: string | number) => formatNumber(value, locale);

  const incomeColumns: Column<Schemas["IncomeLine"]>[] = [
    { key: "key", header: t.incomeSource, isRowHeader: true, cell: (line) => t.income[line.key] },
    { key: "expected", header: t.expected, cell: (line) => money(line.expected) },
    { key: "received", header: t.received, cell: (line) => money(line.received) },
  ];
  const expenseColumns: Column<Schemas["ExpenseLine"]>[] = [
    { key: "category", header: t.expenseCategory, isRowHeader: true, cell: (line) => dict.enums.supplyCategory[line.category] },
    { key: "orders", header: t.orders, cell: (line) => count(line.orders) },
    { key: "amount", header: t.amount, cell: (line) => money(line.amount) },
  ];

  return (
    <article aria-labelledby="report-title" className="space-y-2">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="report-title" className="text-2xl font-bold text-text-dark">
            {fill(t.heading, { name: localized(fair.name, locale) })}
          </h2>
          <p className="mt-2 text-lg">
            {fill(t.dates, {
              start: formatShortDate(fair.start_date, locale),
              end: formatShortDate(fair.end_date, locale),
            })}
            {fair.sites.length > 0 && ` · ${fair.sites.join(", ")}`}
          </p>
          <p className="mt-2 text-base">{t.generatedHint}</p>
        </div>
        <PrintButton label={t.print} />
      </div>

      <DashboardSection id="report-budget" title={t.budgetTitle} intro={t.budgetIntro}>
        <StatGrid wideValues>
          <StatCard label={t.totalExpected} value={money(budget.total_expected_income)} />
          <StatCard label={t.totalReceived} value={money(budget.total_received_income)} />
          <StatCard label={t.totalExpenses} value={money(budget.total_expenses)} />
          <StatCard
            label={t.balance}
            value={money(budget.balance)}
            tone={Number(budget.balance) < 0 ? "warning" : "accent"}
          />
        </StatGrid>
        <div className="mt-6 grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
          <DataTable
            id="report-income"
            caption={t.incomeTitle}
            columns={incomeColumns}
            rows={budget.income}
            rowKey={(line) => line.key}
          />
          {budget.expenses.length === 0 ? (
            <p className="text-lg">{t.noExpenses}</p>
          ) : (
            <DataTable
              id="report-expenses"
              caption={t.expensesTitle}
              columns={expenseColumns}
              rows={budget.expenses}
              rowKey={(line) => line.category}
            />
          )}
        </div>
      </DashboardSection>

      <DashboardSection id="report-volunteers" title={t.volunteersTitle} intro={t.volunteersIntro}>
        <StatGrid wideValues>
          <StatCard label={t.volunteers} value={count(volunteers.volunteers)} />
          <StatCard label={t.hoursPlanned} value={count(volunteers.hours_planned)} />
          <StatCard label={t.hoursDone} value={count(volunteers.hours_done)} />
          <StatCard label={t.valuation} value={money(volunteers.valuation)} tone="accent" />
        </StatGrid>
        <p className="mt-4 text-lg">
          {fill(t.valuationExplained, { hours: count(volunteers.hours_done), rate: money(volunteers.hourly_rate) })}
        </p>
        <form method="get" className="mt-6 flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="hourly-rate" className="block text-lg font-semibold text-text-dark">
              {t.hourlyRate}
            </label>
            <p id="hourly-rate-hint" className="text-base">
              {t.hourlyRateHint}
            </p>
            <input
              id="hourly-rate"
              name="hourly_rate"
              inputMode="decimal"
              defaultValue={rate ?? volunteers.hourly_rate}
              aria-describedby="hourly-rate-hint"
              className="mt-2 min-h-[52px] w-44 rounded-[12px] border border-[#8C7B66] bg-bg-main px-4 text-lg text-text-dark focus:border-primary"
            />
          </div>
          <Button type="submit" variant="secondary">
            {t.recompute}
          </Button>
        </form>
      </DashboardSection>

      <DashboardSection id="report-activity" title={t.activityTitle} intro={t.activityIntro}>
        <StatGrid wideValues>
          <StatCard label={t.exhibitors} value={count(activity.exhibitors_confirmed)} />
          <StatCard label={t.stands} value={count(activity.stands)} />
          <StatCard label={t.programEvents} value={count(activity.program_events)} />
          <StatCard label={t.partners} value={count(activity.partners)} />
          <StatCard label={t.visitorsBooked} value={count(activity.visitors_booked)} />
          <StatCard
            label={t.attendance}
            value={fair.actual_attendance != null ? count(fair.actual_attendance) : t.notCounted}
          />
          <StatCard label={t.surveyResponses} value={count(activity.survey_responses)} />
          <StatCard label={t.localOffers} value={count(activity.local_offers)} />
        </StatGrid>
        <div className="mt-6 grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
          <div>
            <h3 className="mb-3 text-xl font-bold text-text-dark">{t.byActivity}</h3>
            {activity.exhibitors_by_activity.length === 0 ? (
              <p className="text-lg">{t.none}</p>
            ) : (
              <ul className="space-y-1 text-lg">
                {activity.exhibitors_by_activity.map((line) => (
                  <li key={line.key}>{`${dict.enums.activity[line.key]} : ${count(line.count)}`}</li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="mb-3 text-xl font-bold text-text-dark">{t.byProgramCategory}</h3>
            {activity.program_by_category.length === 0 ? (
              <p className="text-lg">{t.none}</p>
            ) : (
              <ul className="space-y-1 text-lg">
                {activity.program_by_category.map((line) => (
                  <li key={line.key}>{`${dict.enums.programCategory[line.key]} : ${count(line.count)}`}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <p className="mt-6 text-lg">
          {fill(t.communication, {
            announcements: count(activity.announcements_published),
            bookings: count(activity.bookings),
          })}
        </p>
      </DashboardSection>
    </article>
  );
}

export default async function ReportPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Report {...props} />
    </Suspense>
  );
}
