import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection, DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import { AssignmentForm } from "@/components/volunteers/assignment-form";
import { ShiftForm } from "@/components/volunteers/shift-form";
import { ShiftBadges, timeRange } from "@/components/volunteers/shift-summary";
import { api } from "@/lib/api/client";
import { shiftAssignmentStatuses } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatDate, formatNumber, localized } from "@/lib/i18n/format";
import { getFair, getSchedule, shiftFormChoices, shiftPlace } from "@/lib/planning-data";
import { expectData, requireUser } from "@/lib/session";

import { assignVolunteer, deleteShift, removeAssignment, updateAssignment, updateShift } from "../actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/shifts/[shiftId]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.editShiftTitle };
}

async function ShiftDetail({ params }: Props) {
  const [{ id, shiftId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const fair = await getFair(id, headers, locale);
  const [schedule, candidates, choices] = await Promise.all([
    getSchedule(id, headers, locale),
    expectData(
      await api.GET("/api/v1/shifts/{shift_id}/candidates", {
        headers,
        params: { path: { shift_id: shiftId } },
      }),
      locale,
    ),
    shiftFormChoices(fair, headers, locale),
  ]);
  const shift = schedule.shifts.find((item) => item.id === shiftId);
  if (!shift) notFound();

  const title = localized(shift.title, locale);
  const place = shiftPlace(shift, locale);
  const titles = new Map(schedule.shifts.map((item) => [item.id, localized(item.title, locale)]));
  const statuses = shiftAssignmentStatuses.map((value) => ({
    value,
    label: dict.enums.shiftAssignmentStatus[value],
  }));
  const levelLabels = [t.levelNone, t.level1, t.level2, t.level3];
  const open = candidates.filter((candidate) => !candidate.already_assigned);
  const common = { common: dict.common, errors: dict.errors };

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/shifts`}>{t.backToShifts}</BackLink>
      <div className="mb-8 space-y-3">
        <h2 className="text-2xl font-bold text-text-dark">{title}</h2>
        <p className="text-xl">
          {formatDate(shift.starts_at, locale)}, {timeRange(shift, locale, t)}
        </p>
        <ShiftBadges shift={shift} t={t} />
        <dl className="grid gap-x-6 gap-y-2 text-lg sm:grid-cols-[auto_1fr]">
          {place && (
            <>
              <dt className="font-semibold">{t.place}</dt>
              <dd>{place}</dd>
            </>
          )}
          <dt className="font-semibold">{t.people}</dt>
          <dd>{fill(t.headcount, { active: shift.active_count, required: shift.required_count })}</dd>
          {shift.required_skill_label && (
            <>
              <dt className="font-semibold">{t.requiredSkill}</dt>
              <dd>{localized(shift.required_skill_label, locale)}</dd>
            </>
          )}
          {shift.contact_name && (
            <>
              <dt className="font-semibold">{t.contactPerson}</dt>
              <dd>
                {shift.contact_name}
                {shift.contact_phone && (
                  <>
                    {" · "}
                    <a href={`tel:${shift.contact_phone}`} className="font-bold text-primary underline">
                      {shift.contact_phone}
                    </a>
                  </>
                )}
              </dd>
            </>
          )}
        </dl>
      </div>

      <DashboardSection id="assignments" title={t.assignmentsTitle}>
        {shift.assignments.length === 0 ? (
          <EmptyState message={t.noAssignments} />
        ) : (
          <ul className="space-y-4">
            {shift.assignments.map((assignment) => {
              const warnings = [
                assignment.is_available === false && t.warnUnavailable,
                assignment.has_required_skill === false && t.warnSkill,
                assignment.conflicting_shift_ids.length > 0 &&
                  `${t.warnConflict} : ${assignment.conflicting_shift_ids
                    .map((other) => titles.get(other) ?? "")
                    .join(", ")}`,
              ].filter((warning): warning is string => Boolean(warning));
              return (
                <li key={assignment.id}>
                  <DetailCard
                    title={assignment.full_name}
                    badge={
                      <StatusBadge tone={assignment.status === "declined" ? "danger" : "neutral"}>
                        {dict.enums.shiftAssignmentStatus[assignment.status]}
                      </StatusBadge>
                    }
                    actions={
                      <ActionButton
                        action={removeAssignment.bind(null, assignment.id)}
                        label={fill(t.removeAssignment, { name: assignment.full_name })}
                        pendingLabel={dict.common.sending}
                        doneMessage={t.assignmentRemoved}
                        errors={dict.errors}
                        errorTitle={dict.common.errorSummary}
                        variant="secondary"
                      />
                    }
                  >
                    <div className="space-y-4">
                      {assignment.phone && (
                        <p className="text-lg">
                          <a href={`tel:${assignment.phone}`} className="font-bold text-primary underline">
                            {assignment.phone}
                          </a>
                        </p>
                      )}
                      {warnings.length > 0 && (
                        <ul className="space-y-2">
                          {warnings.map((warning) => (
                            <li key={warning}>
                              <StatusBadge tone="warning">{warning}</StatusBadge>
                            </li>
                          ))}
                        </ul>
                      )}
                      <AssignmentForm
                        id={assignment.id}
                        name={assignment.full_name}
                        status={assignment.status}
                        hoursDone={assignment.hours_done}
                        statuses={statuses}
                        action={updateAssignment.bind(null, assignment.id)}
                        t={t}
                        {...common}
                      />
                    </div>
                  </DetailCard>
                </li>
              );
            })}
          </ul>
        )}
      </DashboardSection>

      <DashboardSection id="candidates" title={t.candidatesTitle} intro={t.candidatesIntro}>
        {open.length === 0 ? (
          <EmptyState message={t.noCandidates} />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {open.map((candidate) => (
              <li key={candidate.user_id}>
                <DetailCard title={candidate.full_name}>
                  <ul className="mb-4 flex flex-wrap gap-2">
                    {candidate.skill_level !== null && (
                      <li>
                        <StatusBadge tone="success">
                          {fill(t.candidateLevel, { level: levelLabels[candidate.skill_level] ?? "" })}
                        </StatusBadge>
                      </li>
                    )}
                    <li>
                      {candidate.is_available === true && (
                        <StatusBadge tone="success">{t.candidateAvailable}</StatusBadge>
                      )}
                      {candidate.is_available === false && (
                        <StatusBadge tone="warning">{t.candidateUnavailable}</StatusBadge>
                      )}
                      {candidate.is_available === null && <StatusBadge>{t.candidateUnknown}</StatusBadge>}
                    </li>
                    {candidate.has_conflict && (
                      <li>
                        <StatusBadge tone="danger">{t.candidateConflict}</StatusBadge>
                      </li>
                    )}
                    <li>
                      <StatusBadge>
                        {fill(t.candidatePlanned, { hours: formatNumber(candidate.planned_hours, locale) })}
                      </StatusBadge>
                    </li>
                  </ul>
                  <ActionButton
                    action={assignVolunteer.bind(null, shift.id, candidate.user_id)}
                    label={fill(t.assign, { name: candidate.full_name })}
                    pendingLabel={dict.common.sending}
                    doneMessage={t.assigned}
                    errors={dict.errors}
                    errorTitle={dict.common.errorSummary}
                  />
                </DetailCard>
              </li>
            ))}
          </ul>
        )}
      </DashboardSection>

      <DashboardSection id="edit-shift" title={t.editShiftTitle}>
        <ShiftForm
          shift={shift}
          action={updateShift.bind(null, shift.id)}
          {...choices}
          submitLabel={dict.common.save}
          doneMessage={t.shiftSaved}
          t={t}
          {...common}
        />
        <div className="mt-8">
          <ActionButton
            action={deleteShift.bind(null, id, shift.id, locale)}
            label={t.deleteShift}
            pendingLabel={dict.common.sending}
            errors={dict.errors}
            errorTitle={dict.common.errorSummary}
            variant="secondary"
          />
        </div>
      </DashboardSection>
    </>
  );
}

export default async function ShiftPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <ShiftDetail {...props} />
    </Suspense>
  );
}
