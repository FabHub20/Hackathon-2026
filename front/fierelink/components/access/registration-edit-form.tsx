"use client";

import {
  type RegistrationTexts,
  RegistrationFieldsets,
  registrationLabels,
} from "@/components/forms/registration-fieldsets";
import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

export function RegistrationEditForm({
  action,
  registration,
  texts,
  errors,
  errorTitle,
  saveLabel,
  savedMessage,
  pendingLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  registration: Schemas["PublicRegistrationRead"];
  texts: RegistrationTexts;
  errors: ErrorMessages;
  errorTitle: string;
  saveLabel: string;
  savedMessage: string;
  pendingLabel: string;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary, field } = errorsOf(state, errors, registrationLabels(texts.form));
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      {summary && <ErrorSummary title={errorTitle} {...summary} />}
      {state.status === "success" && <Notice tone="success">{savedMessage}</Notice>}
      <RegistrationFieldsets
        texts={texts}
        error={field}
        values={{ ...registration.exhibitor, ...registration }}
      />
      <SubmitButton pending={pending} pendingLabel={pendingLabel}>
        {saveLabel}
      </SubmitButton>
    </form>
  );
}
