"use client";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { type Option, SelectField, TextArea } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Organizers move a registration through its statuses and keep notes for the team. */
export function FollowUpForm({
  action,
  status,
  notes,
  statuses,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  status: string;
  notes: string;
  statuses: Option[];
  t: Dictionary["dashboard"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary, field } = errorsOf(state, errors, { status: t.statusField, notes: t.notes });
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-6">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      {state.status === "success" && <Notice tone="success">{t.updated}</Notice>}
      <SelectField
        name="status"
        label={t.statusField}
        options={statuses}
        defaultValue={status}
        error={field("status")}
      />
      <TextArea
        name="notes"
        label={t.notes}
        hint={t.notesHint}
        optionalLabel={common.optional}
        defaultValue={notes}
        error={field("notes")}
      />
      <SubmitButton pending={pending} pendingLabel={common.sending}>
        {common.save}
      </SubmitButton>
    </form>
  );
}
