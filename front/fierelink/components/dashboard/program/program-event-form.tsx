"use client";

import type { ReactNode } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import { LocalizedFields } from "@/components/dashboard/localized-fields";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { CheckboxField, Fieldset, type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { toLocalInput } from "@/lib/datetime";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Create or edit one programme event: translations, category, place and time slot. */
export function ProgramEventForm({
  action,
  event,
  defaultStart,
  zones,
  categories,
  extraActions,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  event: Schemas["ProgramEventRead"] | null;
  /** Fair time "YYYY-MM-DDTHH:mm" proposed for a new event. */
  defaultStart: string;
  zones: Option[];
  categories: Option[];
  extraActions?: ReactNode;
  t: Dictionary["program"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const labels = {
    title_fr: t.eventTitleFr,
    title_it: t.eventTitleIt,
    title_co: t.eventTitleCo,
    description_fr: t.descriptionFr,
    description_it: t.descriptionIt,
    description_co: t.descriptionCo,
    category: t.category,
    zone_id: t.zone,
    starts_at: t.startsAt,
    ends_at: t.endsAt,
  };
  return (
    <CrudForm
      action={action}
      labels={labels}
      errors={errors}
      errorTitle={common.errorSummary}
      submitLabel={event ? common.save : t.addEvent}
      pendingLabel={common.sending}
      doneMessage={t.saved}
      extraActions={extraActions}
      resetOnSuccess={!event}
    >
      {(field) => (
        <Fieldset legend={event ? t.editEvent : t.addEvent}>
          <LocalizedFields
            prefix="title"
            labels={{ fr: t.eventTitleFr, it: t.eventTitleIt, co: t.eventTitleCo }}
            values={event?.title}
            optionalLabel={common.optional}
            field={field}
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <SelectField
              name="category"
              label={t.category}
              options={categories}
              defaultValue={event?.category ?? "concert"}
              error={field("category")}
            />
            <SelectField
              name="zone_id"
              label={t.zone}
              options={[{ value: "", label: t.noZone }, ...zones]}
              defaultValue={event?.zone_id ?? ""}
              optionalLabel={common.optional}
              error={field("zone_id")}
            />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              name="starts_at"
              label={t.startsAt}
              hint={t.timeHint}
              type="datetime-local"
              defaultValue={event ? toLocalInput(event.starts_at) : defaultStart}
              error={field("starts_at")}
            />
            <TextField
              name="ends_at"
              label={t.endsAt}
              hint={t.timeHint}
              type="datetime-local"
              defaultValue={event ? toLocalInput(event.ends_at) : ""}
              error={field("ends_at")}
            />
          </div>
          <LocalizedFields
            prefix="description"
            labels={{ fr: t.descriptionFr, it: t.descriptionIt, co: t.descriptionCo }}
            values={event?.description}
            multiline
            frenchOptional
            optionalLabel={common.optional}
            field={field}
          />
          <CheckboxField
            name="is_public"
            label={t.isPublic}
            hint={t.isPublicHint}
            defaultChecked={event?.is_public ?? true}
          />
        </Fieldset>
      )}
    </CrudForm>
  );
}
