"use client";

import { type ReactNode, useEffect, useRef } from "react";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";

export type FieldErrorLookup = (name: string) => string | undefined;

/**
 * Reusable CRUD form wrapper: keeps user input on validation error, moves focus to the
 * error summary, and announces success in a polite status region.
 */
export function CrudForm({
  action,
  labels,
  targets,
  errors,
  errorTitle,
  submitLabel,
  pendingLabel,
  doneMessage,
  extraActions,
  resetOnSuccess = false,
  removesItself = false,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  labels: Record<string, string>;
  targets?: Record<string, string>;
  errors: ErrorMessages;
  errorTitle: string;
  submitLabel: string;
  pendingLabel: string;
  /** Static text, or text chosen from the message the action returned. */
  doneMessage?: string | ((message?: string) => string);
  extraActions?: ReactNode;
  /** Empty the fields once saved, for forms that add a new item each time. */
  resetOnSuccess?: boolean;
  /** The form goes away once its action succeeds: announce `doneMessage` page-wide. */
  removesItself?: boolean;
  children: (field: FieldErrorLookup, state: ActionState) => ReactNode;
}) {
  const { state, pending, onSubmit } = useFormAction(
    action,
    removesItself && typeof doneMessage === "string" ? doneMessage : undefined,
  );
  const { summary, field } = errorsOf(state, errors, labels, targets);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (resetOnSuccess && state.status === "success") form.current?.reset();
  }, [resetOnSuccess, state]);

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="space-y-6">
      {summary && <ErrorSummary title={errorTitle} {...summary} />}
      {state.status === "success" && doneMessage && (
        <Notice tone="success">
          {typeof doneMessage === "function" ? doneMessage(state.message) : doneMessage}
        </Notice>
      )}
      {children(field, state)}
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pending={pending} pendingLabel={pendingLabel}>
          {submitLabel}
        </SubmitButton>
        {extraActions}
      </div>
    </form>
  );
}
