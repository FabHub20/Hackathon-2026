"use client";

import type { ReactNode } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Fieldset, type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { toLocalInput } from "@/lib/fair-time";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Create or edit a shift: where, when, how many people, which skill, whom to call. */
export function ShiftForm({
  shift,
  action,
  window,
  zones,
  events,
  skills,
  members,
  doneMessage,
  submitLabel,
  extraActions,
  t,
  common,
  errors,
}: {
  shift?: Schemas["ShiftRead"];
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  /** Earliest and latest values of the time fields, as datetime-local values. */
  window: { min: string; max: string };
  zones: Option[];
  events: Option[];
  skills: Option[];
  members: Option[];
  doneMessage?: string;
  submitLabel: string;
  extraActions?: ReactNode;
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const none = { value: "", label: t.none };
  const labels = {
    title_fr: t.shiftTitleFr,
    title_it: t.shiftTitleIt,
    title_co: t.shiftTitleCo,
    title: t.shiftTitleFr,
    starts_at: t.startsAt,
    ends_at: t.endsAt,
    required_count: t.requiredCount,
    zone_id: t.zone,
    program_event_id: t.programEvent,
    required_skill_id: t.requiredSkillField,
    contact_id: t.contactField,
  };
  return (
    <CrudForm
      action={action}
      labels={labels}
      errors={errors}
      errorTitle={common.errorSummary}
      submitLabel={submitLabel}
      pendingLabel={common.sending}
      doneMessage={doneMessage}
      extraActions={extraActions}
    >
      {(field) => (
        <>
          <Fieldset legend={t.titleLegend}>
            <TextField
              name="title_fr"
              lang="fr"
              label={t.shiftTitleFr}
              defaultValue={shift?.title.fr ?? ""}
              error={field("title_fr") ?? field("title")}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="title_it"
                lang="it"
                label={t.shiftTitleIt}
                optionalLabel={common.optional}
                defaultValue={shift?.title.it ?? ""}
                error={field("title_it")}
              />
              <TextField
                name="title_co"
                lang="co"
                label={t.shiftTitleCo}
                optionalLabel={common.optional}
                defaultValue={shift?.title.co ?? ""}
                error={field("title_co")}
              />
            </div>
          </Fieldset>
          <Fieldset legend={t.when}>
            <p className="text-base">{t.fairTimeHint}</p>
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="starts_at"
                type="datetime-local"
                label={t.startsAt}
                min={window.min}
                max={window.max}
                defaultValue={shift ? toLocalInput(shift.starts_at) : ""}
                error={field("starts_at")}
              />
              <TextField
                name="ends_at"
                type="datetime-local"
                label={t.endsAt}
                min={window.min}
                max={window.max}
                defaultValue={shift ? toLocalInput(shift.ends_at) : ""}
                error={field("ends_at")}
              />
            </div>
          </Fieldset>
          <Fieldset legend={t.place}>
            <div className="grid gap-6 sm:grid-cols-2">
              <SelectField
                name="zone_id"
                label={t.zone}
                optionalLabel={common.optional}
                options={[none, ...zones]}
                defaultValue={shift?.zone_id ?? ""}
                error={field("zone_id")}
              />
              <SelectField
                name="program_event_id"
                label={t.programEvent}
                optionalLabel={common.optional}
                options={[none, ...events]}
                defaultValue={shift?.program_event_id ?? ""}
                error={field("program_event_id")}
              />
            </div>
          </Fieldset>
          <Fieldset legend={t.people}>
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="required_count"
                type="number"
                inputMode="numeric"
                min={1}
                max={1000}
                label={t.requiredCount}
                defaultValue={String(shift?.required_count ?? 1)}
                error={field("required_count")}
              />
              <SelectField
                name="required_skill_id"
                label={t.requiredSkillField}
                optionalLabel={common.optional}
                options={[none, ...skills]}
                defaultValue={shift?.required_skill_id ?? ""}
                error={field("required_skill_id")}
              />
              <SelectField
                name="contact_id"
                label={t.contactField}
                optionalLabel={common.optional}
                options={[none, ...members]}
                defaultValue={shift?.contact_id ?? ""}
                error={field("contact_id")}
              />
            </div>
          </Fieldset>
        </>
      )}
    </CrudForm>
  );
}
