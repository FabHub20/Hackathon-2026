import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import { DashboardSection, EmptyState, StatCard, StatGrid } from "@/components/dashboard/shell";
import { ButtonLink } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/types";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatNumber, localized } from "@/lib/i18n/format";
import { getFair, getSkills } from "@/lib/planning-data";
import { expectData, requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/volunteers">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.volunteersTitle };
}

async function Volunteers({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const fair = await getFair(id, headers, locale);
  const [volunteers, hours, skills] = await Promise.all([
    expectData(
      await api.GET("/api/v1/fairs/{fair_id}/volunteers", {
        headers,
        params: { path: { fair_id: id } },
      }),
      locale,
    ),
    expectData(
      await api.GET("/api/v1/fairs/{fair_id}/volunteer-hours", {
        headers,
        params: { path: { fair_id: id } },
      }),
      locale,
    ),
    getSkills(fair.organization_id, headers, locale),
  ]);
  const skillNames = new Map(skills.map((skill) => [skill.id, localized(skill.label, locale)]));
  const levelLabels = [t.levelNone, t.level1, t.level2, t.level3];
  const hoursLabel = (value: string) => fill(t.hours, { hours: formatNumber(value, locale) });
  const base = `/${locale}/dashboard/fairs/${id}/volunteers`;

  const columns: Column<Schemas["VolunteerOverview"]>[] = [
    {
      key: "name",
      header: t.memberName,
      isRowHeader: true,
      cell: (row) => (
        <Link
          href={`${base}/${row.user_id}`}
          aria-label={fill(t.editVolunteer, { name: row.full_name })}
          className="text-primary underline"
        >
          {row.full_name}
        </Link>
      ),
    },
    {
      key: "phone",
      header: t.memberPhone,
      cell: (row) =>
        row.phone && (
          <a href={`tel:${row.phone}`} className="text-primary underline">
            {row.phone}
          </a>
        ),
    },
    {
      key: "skills",
      header: t.colSkills,
      cell: (row) =>
        row.skills.length === 0 ? (
          t.notDeclared
        ) : (
          <ul>
            {row.skills.map((skill) => (
              <li key={skill.skill_id}>
                {`${skillNames.get(skill.skill_id) ?? ""} (${levelLabels[skill.level] ?? skill.level})`}
              </li>
            ))}
          </ul>
        ),
    },
    {
      key: "availability",
      header: t.colAvailability,
      cell: (row) =>
        row.availabilities.length === 0
          ? t.notDeclared
          : fill(t.slotCount, { count: row.availabilities.length }),
    },
    { key: "shifts", header: t.colShifts, cell: (row) => row.shift_count },
    { key: "planned", header: t.colPlanned, cell: (row) => hoursLabel(row.planned_hours) },
    { key: "done", header: t.colDone, cell: (row) => hoursLabel(row.done_hours) },
  ];

  const hoursColumns: Column<Schemas["VolunteerHoursRow"]>[] = [
    { key: "name", header: t.memberName, isRowHeader: true, cell: (row) => row.full_name },
    { key: "shifts", header: t.colShifts, cell: (row) => row.shift_count },
    { key: "doneShifts", header: t.colDoneShifts, cell: (row) => row.done_shifts },
    { key: "planned", header: t.colPlanned, cell: (row) => hoursLabel(row.planned_hours) },
    { key: "done", header: t.colDone, cell: (row) => hoursLabel(row.done_hours) },
  ];

  const declared = volunteers.filter((row) => row.availabilities.length > 0).length;

  return (
    <>
      <DashboardSection
        id="volunteers"
        title={t.volunteersTitle}
        intro={t.volunteersIntro}
        action={
          <ButtonLink href={`/${locale}/dashboard/organizations/${fair.organization_id}/members`} variant="secondary">
            {t.inviteTitle}
          </ButtonLink>
        }
      >
        <StatGrid>
          <StatCard label={t.statVolunteers} value={volunteers.length} />
          <StatCard label={t.statAvailable} value={`${declared} / ${volunteers.length}`} />
          <StatCard label={t.statPlannedHours} value={hoursLabel(hours.planned_hours)} />
          <StatCard label={t.statDoneHours} value={hoursLabel(hours.done_hours)} tone="accent" />
        </StatGrid>
        <div className="mt-6">
          {volunteers.length === 0 ? (
            <EmptyState message={t.noVolunteers} />
          ) : (
            <DataTable
              id="fair-volunteers"
              caption={t.volunteersTitle}
              columns={columns}
              rows={volunteers}
              rowKey={(row) => row.user_id}
            />
          )}
        </div>
      </DashboardSection>

      <DashboardSection id="volunteer-hours" title={t.hoursTitle} intro={t.hoursIntro}>
        {hours.rows.length === 0 ? (
          <EmptyState message={t.noHours} />
        ) : (
          <DataTable
            id="volunteer-hours-table"
            caption={t.hoursCaption}
            columns={hoursColumns}
            rows={hours.rows}
            rowKey={(row) => row.user_id}
            minWidth="min-w-[36rem]"
          />
        )}
      </DashboardSection>
    </>
  );
}

export default async function FairVolunteersPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Volunteers {...props} />
    </Suspense>
  );
}
