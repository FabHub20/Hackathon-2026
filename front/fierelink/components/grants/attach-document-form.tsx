"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, SelectField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";

/** Reuse a document uploaded once for the association, instead of sending it again. */
export function AttachDocumentForm({
  action,
  documents,
  label,
  hint,
  submitLabel,
  doneMessage,
  errors,
  errorTitle,
  pendingLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  /** Values are "documentTypeId:organizationDocumentId". */
  documents: Option[];
  label: string;
  hint: string;
  submitLabel: string;
  doneMessage: string;
  errors: ErrorMessages;
  errorTitle: string;
  pendingLabel: string;
}) {
  return (
    <CrudForm
      action={action}
      labels={{ organization_document_id: label }}
      errors={errors}
      errorTitle={errorTitle}
      submitLabel={submitLabel}
      pendingLabel={pendingLabel}
      doneMessage={doneMessage}
    >
      {(field) => (
        <SelectField
          name="organization_document_id"
          label={label}
          hint={hint}
          options={documents}
          error={field("organization_document_id")}
        />
      )}
    </CrudForm>
  );
}
