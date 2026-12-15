"use client";

import { useState } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Fieldset, type Option, SelectField, TextArea, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";

function toSlug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/** Shared create/edit form for a fair's multilingual details, dates, status and attendance. */
export function FairForm({
  action,
  fair,
  organizations,
  defaultOrganizationId,
  statuses,
  t,
  common,
  errors,
  submitLabel,
  doneMessage,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  fair?: Schemas["FairRead"];
  organizations?: Option[];
  defaultOrganizationId?: string;
  statuses: Option[];
  t: Dictionary["dashboard"];
  common: Dictionary["common"];
  errors: ErrorMessages;
  submitLabel: string;
  doneMessage?: string;
}) {
  const [slugValue, setSlugValue] = useState(fair?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(fair?.slug));

  const labels: Record<string, string> = {
    organization_id: t.organizationField,
    name_fr: t.nameFr,
    name_it: t.nameIt,
    name_co: t.nameCo,
    slug: t.slugField,
    edition: t.editionField,
    status: t.fairStatusField,
    start_date: t.startDate,
    end_date: t.endDate,
    registration_deadline: t.registrationDeadline,
    expected_attendance: t.expectedAttendance,
    actual_attendance: t.actualAttendance,
    description_fr: t.descriptionFr,
    description_it: t.descriptionIt,
    description_co: t.descriptionCo,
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
    >
      {(field) => (
        <>
          <Fieldset legend={t.fairInfoTitle}>
            {organizations && organizations.length > 0 && (
              <SelectField
                name="organization_id"
                label={t.organizationField}
                options={organizations}
                defaultValue={defaultOrganizationId ?? organizations[0]?.value}
                error={field("organization_id")}
              />
            )}
            <TextField
              name="name_fr"
              label={t.nameFr}
              defaultValue={fair?.name.fr ?? ""}
              onChange={(event) => {
                if (!slugTouched) setSlugValue(toSlug(event.target.value));
              }}
              error={field("name_fr")}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="name_it"
                label={t.nameIt}
                defaultValue={fair?.name.it ?? ""}
                optionalLabel={common.optional}
                error={field("name_it")}
              />
              <TextField
                name="name_co"
                label={t.nameCo}
                defaultValue={fair?.name.co ?? ""}
                optionalLabel={common.optional}
                error={field("name_co")}
              />
            </div>
            <TextField
              name="slug"
              label={t.slugField}
              hint={t.slugHint}
              value={slugValue}
              onChange={(event) => {
                setSlugTouched(true);
                setSlugValue(event.target.value);
              }}
              error={field("slug")}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <SelectField
                name="status"
                label={t.fairStatusField}
                options={statuses}
                defaultValue={fair?.status ?? "draft"}
                error={field("status")}
              />
              <TextField
                name="edition"
                label={t.editionField}
                type="number"
                min={1}
                defaultValue={fair?.edition ?? ""}
                optionalLabel={common.optional}
                error={field("edition")}
              />
            </div>
            <div className="grid gap-6 sm:grid-cols-3">
              <TextField
                name="start_date"
                label={t.startDate}
                type="date"
                defaultValue={fair?.start_date ?? ""}
                error={field("start_date")}
              />
              <TextField
                name="end_date"
                label={t.endDate}
                type="date"
                defaultValue={fair?.end_date ?? ""}
                error={field("end_date")}
              />
              <TextField
                name="registration_deadline"
                label={t.registrationDeadline}
                type="date"
                defaultValue={fair?.registration_deadline ?? ""}
                optionalLabel={common.optional}
                error={field("registration_deadline")}
              />
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="expected_attendance"
                label={t.expectedAttendance}
                type="number"
                min={0}
                defaultValue={fair?.expected_attendance ?? ""}
                optionalLabel={common.optional}
                error={field("expected_attendance")}
              />
              {fair && (
                <TextField
                  name="actual_attendance"
                  label={t.actualAttendance}
                  type="number"
                  min={0}
                  defaultValue={fair.actual_attendance ?? ""}
                  optionalLabel={common.optional}
                  error={field("actual_attendance")}
                />
              )}
            </div>
            <TextArea
              name="description_fr"
              label={t.descriptionFr}
              defaultValue={fair?.description?.fr ?? ""}
              optionalLabel={common.optional}
              error={field("description_fr")}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <TextArea
                name="description_it"
                label={t.descriptionIt}
                defaultValue={fair?.description?.it ?? ""}
                optionalLabel={common.optional}
                error={field("description_it")}
              />
              <TextArea
                name="description_co"
                label={t.descriptionCo}
                defaultValue={fair?.description?.co ?? ""}
                optionalLabel={common.optional}
                error={field("description_co")}
              />
            </div>
          </Fieldset>
        </>
      )}
    </CrudForm>
  );
}
