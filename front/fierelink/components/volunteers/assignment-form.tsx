"use client";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { type Option, SelectField, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Answer and hours of one person on a shift, recorded by an organizer. */
export function AssignmentForm({
  id,
  name,
  status,
  hoursDone,
  statuses,
  action,
  t,
  common,
  errors,
}: {
  /** Assignment id, also used to keep field ids unique on the page. */
  id: string;
  name: string;
  status: string;
  hoursDone: string | null;
  statuses: Option[];
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary, field } = errorsOf(state, errors, {
    status: t.assignmentStatus,
    hours_done: t.hoursDone,
  });
  return (
    <form onSubmit={onSubmit} noValidate aria-label={name} className="space-y-4">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      {state.status === "success" && <Notice tone="success">{t.assignmentSaved}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="status"
          id={`status-${id}`}
          label={t.assignmentStatus}
          options={statuses}
          defaultValue={status}
          error={field("status")}
        />
        <TextField
          name="hours_done"
          id={`hours-${id}`}
          label={t.hoursDone}
          hint={t.hoursDoneHint}
          inputMode="decimal"
          optionalLabel={common.optional}
          defaultValue={hoursDone ?? ""}
          error={field("hours_done")}
        />
      </div>
      <SubmitButton pending={pending} pendingLabel={common.sending}>
        {common.save}
      </SubmitButton>
    </form>
  );
}
