"use client";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { CheckboxField, Fieldset } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { addDays, availabilityDays, availabilitySlots, toLocalInput } from "@/lib/fair-time";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatDate, formatShortDate, formatTime } from "@/lib/i18n/format";

type Slot = Schemas["AvailabilitySlotRead"];

const starts = new Set<string>(availabilitySlots.map((slot) => slot.start));
const ends = new Set<string>(availabilitySlots.map((slot) => slot.end));

/**
 * Split saved slots into those the half-day boxes can show (same day, box boundaries)
 * and the others, typed by an organizer or an older version, kept as they are.
 */
function sortSlots(slots: Slot[], days: string[]) {
  const ticked = new Set<string>();
  const others: Slot[] = [];
  for (const slot of slots) {
    const [startDay, startTime] = toLocalInput(slot.starts_at).split("T");
    const [endDay, endTime] = toLocalInput(slot.ends_at).split("T");
    const fits =
      startDay === endDay && days.includes(startDay) && starts.has(startTime) && ends.has(endTime);
    if (!fits) {
      others.push(slot);
      continue;
    }
    for (const box of availabilitySlots) {
      if (box.start >= startTime && box.end <= endTime) ticked.add(`${startDay}|${box.key}`);
    }
  }
  return { ticked, others };
}

/** Half-day boxes per fair day: simple to tick on a phone, by volunteers or for them. */
export function AvailabilityForm({
  id,
  fair,
  today,
  slots,
  action,
  locale,
  doneMessage,
  t,
  common,
  errors,
}: {
  /** Prefix of the field ids, unique on the page. */
  id: string;
  fair: { start_date: string; end_date: string };
  /** Fair day of the request: past days are not offered. */
  today: string;
  slots: Slot[];
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  doneMessage: string;
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary } = errorsOf(state, errors, { slots: t.availabilityHint });
  const days = availabilityDays(fair, today);
  const setUpDay = addDays(fair.start_date, -1);
  const { ticked, others } = sortSlots(slots, days);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      {state.status === "success" && <Notice tone="success">{doneMessage}</Notice>}
      <p className="text-lg">{t.availabilityHint}</p>
      <div className="grid gap-6 md:grid-cols-2">
        {days.map((day) => {
          const label = formatDate(day, locale);
          return (
            <Fieldset
              key={day}
              legend={day === setUpDay ? fill(t.availabilitySetupDay, { day: label }) : label}
            >
              {availabilitySlots.map((slot) => (
                <CheckboxField
                  key={slot.key}
                  name="slot"
                  id={`${id}-${day}-${slot.key}`}
                  value={`${day}|${slot.key}`}
                  label={t[`slot_${slot.key}`]}
                  defaultChecked={ticked.has(`${day}|${slot.key}`)}
                />
              ))}
            </Fieldset>
          );
        })}
      </div>
      {others.length > 0 && (
        <Fieldset legend={t.otherSlots}>
          <p className="text-base">{t.otherSlotsHint}</p>
          {others.map((slot) => (
            <CheckboxField
              key={slot.id}
              name="keep"
              id={`${id}-keep-${slot.id}`}
              value={`${slot.starts_at}|${slot.ends_at}`}
              defaultChecked
              label={`${formatShortDate(slot.starts_at, locale)}, ${fill(t.timeRange, {
                start: formatTime(slot.starts_at, locale),
                end: formatTime(slot.ends_at, locale),
              })}`}
            />
          ))}
        </Fieldset>
      )}
      <SubmitButton pending={pending} pendingLabel={common.sending}>
        {common.save}
      </SubmitButton>
    </form>
  );
}
