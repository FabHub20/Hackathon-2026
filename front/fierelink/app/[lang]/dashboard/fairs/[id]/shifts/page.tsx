import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { DashboardSection, DetailCard, EmptyState, StatCard, StatGrid } from "@/components/dashboard/shell";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { ShiftBadges, timeRange } from "@/components/volunteers/shift-summary";
import { fairDay } from "@/lib/fair-time";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatDate, localized } from "@/lib/i18n/format";
import { getSchedule, shiftPlace } from "@/lib/planning-data";
import { requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/shifts">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.shiftsTitle };
}

async function Shifts({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const schedule = await getSchedule(id, headers, locale);
  const base = `/${locale}/dashboard/fairs/${id}/shifts`;
  const titles = new Map(schedule.shifts.map((shift) => [shift.id, localized(shift.title, locale)]));

  const days = new Map<string, typeof schedule.shifts>();
  const ordered = [...schedule.shifts].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  for (const shift of ordered) {
    const day = fairDay(shift.starts_at);
    days.set(day, [...(days.get(day) ?? []), shift]);
  }

  return (
    <>
      <DashboardSection
        id="shifts"
        title={t.shiftsTitle}
        intro={t.shiftsIntro}
        action={
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={`${base}/new`}>{t.newShift}</ButtonLink>
            <ButtonLink href={`${base}/suggestions`} variant="secondary">
              {t.suggestShifts}
            </ButtonLink>
            <ButtonLink href={`${base}/print`} variant="secondary">
              {t.printSchedule}
            </ButtonLink>
          </div>
        }
      >
        <StatGrid>
          <StatCard label={t.statShifts} value={schedule.shifts.length} />
          <StatCard label={t.statRequired} value={schedule.required_total} />
          <StatCard label={t.statAssigned} value={schedule.assigned_total} tone="accent" />
          <StatCard
            label={t.statMissing}
            value={schedule.missing_total}
            tone={schedule.missing_total > 0 ? "warning" : "neutral"}
          />
          <StatCard
            label={t.statGaps}
            value={schedule.shifts_with_gaps}
            tone={schedule.shifts_with_gaps > 0 ? "warning" : "neutral"}
          />
        </StatGrid>
      </DashboardSection>

      {schedule.conflicts.length > 0 && (
        <DashboardSection id="conflicts" title={t.conflictsTitle}>
          <Notice tone="error" title={t.conflictsIntro}>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              {schedule.conflicts.map((conflict) => (
                <li key={conflict.user_id}>
                  {fill(t.conflictItem, {
                    name: conflict.full_name,
                    shifts: conflict.shift_ids.map((shiftId) => titles.get(shiftId) ?? "").join(", "),
                  })}
                </li>
              ))}
            </ul>
          </Notice>
        </DashboardSection>
      )}

      {schedule.shifts.length === 0 ? (
        <EmptyState
          message={t.noShifts}
          action={<ButtonLink href={`${base}/suggestions`}>{t.suggestShifts}</ButtonLink>}
        />
      ) : (
        [...days.entries()].map(([day, shifts]) => (
          <DashboardSection key={day} id={`day-${day}`} title={formatDate(day, locale)}>
            <ul className="space-y-4">
              {shifts.map((shift) => {
                const title = localized(shift.title, locale);
                const place = shiftPlace(shift, locale);
                const people = shift.assignments.filter((item) => item.status !== "declined");
                return (
                  <li key={shift.id}>
                    <DetailCard
                      title={`${timeRange(shift, locale, t)} · ${title}`}
                      badge={<ShiftBadges shift={shift} t={t} />}
                      actions={
                        <Link
                          href={`${base}/${shift.id}`}
                          aria-label={`${t.edit} : ${title}`}
                          className="inline-flex min-h-12 items-center rounded-lg border-2 border-primary px-4 py-2 text-lg font-semibold text-primary hover:bg-secondary-light"
                        >
                          {t.edit}
                        </Link>
                      }
                    >
                      <dl className="grid gap-x-6 gap-y-2 text-lg sm:grid-cols-[auto_1fr]">
                        {place && (
                          <>
                            <dt className="font-semibold">{t.place}</dt>
                            <dd>{place}</dd>
                          </>
                        )}
                        <dt className="font-semibold">{t.people}</dt>
                        <dd>
                          {fill(t.headcount, { active: shift.active_count, required: shift.required_count })}
                          {people.length > 0 && ` : ${people.map((item) => item.full_name).join(", ")}`}
                        </dd>
                        {shift.required_skill_label && (
                          <>
                            <dt className="font-semibold">{t.requiredSkill}</dt>
                            <dd>{localized(shift.required_skill_label, locale)}</dd>
                          </>
                        )}
                        {shift.contact_name && (
                          <>
                            <dt className="font-semibold">{t.contactPerson}</dt>
                            <dd>{shift.contact_name}</dd>
                          </>
                        )}
                      </dl>
                    </DetailCard>
                  </li>
                );
              })}
            </ul>
          </DashboardSection>
        ))
      )}
    </>
  );
}

export default async function FairShiftsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Shifts {...props} />
    </Suspense>
  );
}
