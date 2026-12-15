"use client";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";

/** A single-button form (submit a file, accept a quote...) with its outcome announced. */
export function ActionButton({
  action,
  label,
  pendingLabel,
  doneMessage,
  errors,
  errorTitle,
  variant,
  fields = {},
  removesItself = false,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  label: string;
  pendingLabel: string;
  doneMessage?: string;
  errors: ErrorMessages;
  errorTitle: string;
  variant?: "primary" | "secondary";
  /** Hidden values sent with the click, such as a token held by the page. */
  fields?: Record<string, string>;
  /** The button goes away with what it deletes or settles: announce the outcome page-wide. */
  removesItself?: boolean;
}) {
  const { state, pending, onSubmit } = useFormAction(action, removesItself ? doneMessage : undefined);
  const { summary } = errorsOf(state, errors, {});
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {summary && <ErrorSummary title={errorTitle} {...summary} />}
      {state.status === "success" && doneMessage && <Notice tone="success">{doneMessage}</Notice>}
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <SubmitButton pending={pending} pendingLabel={pendingLabel} variant={variant}>
        {label}
      </SubmitButton>
    </form>
  );
}
