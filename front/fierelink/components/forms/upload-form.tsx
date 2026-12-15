"use client";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { type Option, SelectField, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";

export type DocumentTypeField = {
  label: string;
  options: Option[];
  /** Left out when the API does not record an end of validity for these files. */
  expiresLabel?: string;
  expiresHint?: string;
  optional: string;
};

/** Sends one file; for documents, also asks which document it is and until when it is valid. */
export function UploadForm({
  action,
  fileLabel,
  fileHint,
  accept,
  submitLabel,
  pendingLabel,
  doneMessage,
  errors,
  errorTitle,
  documentType,
  fileId = "file",
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  fileLabel: string;
  fileHint: string;
  accept: string;
  submitLabel: string;
  pendingLabel: string;
  doneMessage: string;
  errors: ErrorMessages;
  errorTitle: string;
  documentType?: DocumentTypeField;
  /** Distinct id when the page holds several upload forms. */
  fileId?: string;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const labels: Record<string, string> = { file: fileLabel };
  if (documentType) {
    labels.document_type_id = documentType.label;
    if (documentType.expiresLabel) labels.expires_at = documentType.expiresLabel;
  }
  const { summary, field } = errorsOf(state, errors, labels, { file: fileId });
  return (
    <form onSubmit={onSubmit} noValidate encType="multipart/form-data" className="space-y-6">
      {summary && <ErrorSummary title={errorTitle} {...summary} />}
      {state.status === "success" && <Notice tone="success">{doneMessage}</Notice>}
      {documentType && (
        <>
          <SelectField
            name="document_type_id"
            label={documentType.label}
            options={documentType.options}
            error={field("document_type_id")}
          />
          {documentType.expiresLabel && (
            <TextField
              name="expires_at"
              label={documentType.expiresLabel}
              hint={documentType.expiresHint}
              type="date"
              optionalLabel={documentType.optional}
              error={field("expires_at")}
            />
          )}
        </>
      )}
      <TextField
        name="file"
        id={fileId}
        label={fileLabel}
        hint={fileHint}
        type="file"
        accept={accept}
        error={field("file")}
        className="mt-2 block w-full text-lg file:mr-4 file:min-h-12 file:rounded-lg file:border-2 file:border-primary file:bg-bg-main file:px-4 file:font-semibold file:text-primary"
      />
      <SubmitButton pending={pending} pendingLabel={pendingLabel}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
