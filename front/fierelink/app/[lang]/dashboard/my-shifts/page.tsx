import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { type BadgeTone, DashboardSection, DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import { PageTitle } from "@/components/page-title";
import { type OpenShiftItem, OpenShiftList } from "@/components/volunteers/open-shift-list";
import { timeRange } from "@/components/volunteers/shift-summary";
import { api } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/types";
import { fairDay, requestTime } from "@/lib/fair-time";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatDate, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { respondToShift, takeOpenShift, updateMyTask } from "@/app/[lang]/dashboard/me/actions";

type Props = PageProps<"/[lang]/dashboard/my-shifts">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.myShiftsTitle };
}

const assignmentTone: Record<Schemas["ShiftAssignmentStatus"], BadgeTone> = {
  proposed: "warning",
  accepted: "success",
  declined: "danger",
  done: "success",
  no_show: "neutral",
};

/** The volunteer's own page, made for a phone: when, where, whom to call, and a yes/no answer. */
async function MyShifts({ searchParams }: Props) {
  const [query, locale, dict] = await Promise.all([searchParams, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const includePast = query.past === "1";
  const [shifts, tasks, open] = await Promise.all([
    expectData(
      await api.GET("/api/v1/me/shifts", {
        headers,
        params: { query: { include_past: includePast } },
      }),
      locale,
    ),
    expectData(await api.GET("/api/v1/me/tasks", { headers }), locale),
    expectData(await api.GET("/api/v1/me/open-shifts", { headers }), locale),
  ]);
  const today = fairDay(requestTime().toISOString());
  const openShifts: OpenShiftItem[] = open.map((shift) => {
    const zone = shift.zone_name ? localized(shift.zone_name, locale) : "";
    const skill = shift.required_skill_label ? localized(shift.required_skill_label, locale) : "";
    return {
      id: shift.shift_id,
      title: localized(shift.title, locale),
      when: `${formatDate(shift.starts_at, locale)}, ${timeRange(shift, locale, t)}`,
      place: [zone, shift.site_name].filter(Boolean).join(", "),
      fair: `${localized(shift.fair_name, locale)} (${shift.organization_name})`,
      places: fill(t.placesLeft, { count: shift.missing_count }),
      skill: skill
        ? {
            text: shift.has_required_skill ? t.hasSkill : fill(t.lacksSkill, { skill }),
            ok: Boolean(shift.has_required_skill),
          }
        : undefined,
    };
  });
  const base = `/${locale}/dashboard/my-shifts`;
  const button = { pendingLabel: dict.common.sending, errors: dict.errors, errorTitle: dict.common.errorSummary };

  return (
    <>
      <BackLink href={`/${locale}/dashboard`}>{dict.dashboard.backToDashboard}</BackLink>
      <PageTitle intro={t.myShiftsIntro}>{t.myShiftsTitle}</PageTitle>
      <p className="mb-8 text-lg">
        <Link href={includePast ? base : `${base}?past=1`} className="inline-flex min-h-12 items-center underline">
          {includePast ? t.hidePast : t.showPast}
        </Link>
      </p>

      <DashboardSection id="my-shifts" title={t.myShiftsTitle}>
        {shifts.length === 0 ? (
          <EmptyState message={t.noMyShifts} />
        ) : (
          <ul className="space-y-4">
            {shifts.map((shift) => {
              const title = localized(shift.title, locale);
              const zone = shift.zone_name ? localized(shift.zone_name, locale) : "";
              const place = [zone, shift.site_name, shift.site_address].filter(Boolean).join(", ");
              const open = shift.status === "proposed" || shift.status === "accepted" || shift.status === "declined";
              return (
                <li key={shift.assignment_id}>
                  <DetailCard
                    title={title}
                    badge={
                      <StatusBadge tone={assignmentTone[shift.status]}>
                        {dict.enums.shiftAssignmentStatus[shift.status]}
                      </StatusBadge>
                    }
                  >
                    <dl className="grid gap-x-6 gap-y-2 text-lg sm:grid-cols-[auto_1fr]">
                      <dt className="font-semibold">{t.when}</dt>
                      <dd>
                        {formatDate(shift.starts_at, locale)}, {timeRange(shift, locale, t)}
                      </dd>
                      {place && (
                        <>
                          <dt className="font-semibold">{t.place}</dt>
                          <dd>{place}</dd>
                        </>
                      )}
                      <dt className="font-semibold">{t.fairLabel}</dt>
                      <dd>{`${localized(shift.fair_name, locale)} (${shift.organization_name})`}</dd>
                    </dl>
                    {shift.contact_name && shift.contact_phone && (
                      <p className="mt-4">
                        <a
                          href={`tel:${shift.contact_phone}`}
                          className="inline-flex min-h-12 items-center rounded-lg border-2 border-primary px-4 py-2 text-lg font-bold text-primary underline hover:bg-secondary-light"
                        >
                          {fill(t.call, { name: shift.contact_name, phone: shift.contact_phone })}
                        </a>
                      </p>
                    )}
                    {shift.contact_name && !shift.contact_phone && (
                      <p className="mt-4 text-lg">{`${t.contactPerson} : ${shift.contact_name}`}</p>
                    )}
                    {open && (
                      <div className="mt-4 flex flex-wrap gap-3">
                        {shift.status !== "accepted" && (
                          <ActionButton
                            action={respondToShift.bind(null, shift.assignment_id, "accepted")}
                            label={t.accept}
                            doneMessage={t.acceptedMessage}
                            {...button}
                          />
                        )}
                        {shift.status !== "declined" && (
                          <ActionButton
                            action={respondToShift.bind(null, shift.assignment_id, "declined")}
                            label={t.decline}
                            doneMessage={t.declinedMessage}
                            variant="secondary"
                            {...button}
                          />
                        )}
                      </div>
                    )}
                  </DetailCard>
                </li>
              );
            })}
          </ul>
        )}
      </DashboardSection>

      <DashboardSection id="my-tasks" title={t.myTasksTitle}>
        {tasks.length === 0 ? (
          <EmptyState message={t.noMyTasks} />
        ) : (
          <ul className="space-y-4">
            {tasks.map((task) => (
              <li key={task.id}>
                <DetailCard
                  title={task.title}
                  badge={
                    <span className="flex flex-wrap gap-2">
                      <StatusBadge tone={task.status === "done" ? "success" : "neutral"}>
                        {dict.enums.taskStatus[task.status]}
                      </StatusBadge>
                      {task.status !== "done" && task.due_date && task.due_date < today && (
                        <StatusBadge tone="danger">{t.overdue}</StatusBadge>
                      )}
                    </span>
                  }
                >
                  <p className="text-lg">{localized(task.fair_name, locale)}</p>
                  {task.due_date && (
                    <p className="text-lg">{fill(t.dueOn, { date: formatDate(task.due_date, locale) })}</p>
                  )}
                  {task.description && <p className="mt-2 whitespace-pre-line text-lg">{task.description}</p>}
                  {task.status !== "done" && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {task.status === "todo" && (
                        <ActionButton
                          action={updateMyTask.bind(null, task.id)}
                          label={t.markDoing}
                          doneMessage={t.taskUpdated}
                          fields={{ status: "doing" }}
                          variant="secondary"
                          {...button}
                        />
                      )}
                      <ActionButton
                        action={updateMyTask.bind(null, task.id)}
                        label={t.markDone}
                        doneMessage={t.taskUpdated}
                        fields={{ status: "done" }}
                        {...button}
                      />
                    </div>
                  )}
                </DetailCard>
              </li>
            ))}
          </ul>
        )}
      </DashboardSection>

      <DashboardSection id="open-shifts" title={t.openShiftsTitle} intro={t.openShiftsIntro}>
        <OpenShiftList
          shifts={openShifts}
          take={takeOpenShift}
          labels={{
            take: t.takeShift,
            takeNamed: t.takeShiftNamed,
            taken: t.shiftTaken,
            empty: t.noOpenShifts,
            sending: dict.common.sending,
          }}
          errors={dict.errors}
        />
      </DashboardSection>
    </>
  );
}

export default async function MyShiftsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <MyShifts {...props} />
    </Suspense>
  );
}
