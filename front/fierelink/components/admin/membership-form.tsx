"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, SelectField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";

/** Adds the person to an association, which gives them access to its fairs. */
export function MembershipForm({
  action,
  organizations,
  label,
  submitLabel,
  doneMessage,
  errors,
  errorTitle,
  pendingLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  organizations: Option[];
  label: string;
  submitLabel: string;
  doneMessage: string;
  errors: ErrorMessages;
  errorTitle: string;
  pendingLabel: string;
}) {
  return (
    <CrudForm
      action={action}
      labels={{ organization_id: label }}
      errors={errors}
      errorTitle={errorTitle}
      submitLabel={submitLabel}
      pendingLabel={pendingLabel}
      doneMessage={doneMessage}
    >
      {(field) => (
        <SelectField
          name="organization_id"
          label={label}
          options={organizations}
          error={field("organization_id")}
        />
      )}
    </CrudForm>
  );
}
