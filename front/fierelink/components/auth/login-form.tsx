"use client";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { TextField } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function LoginForm({
  action,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  t: Dictionary["login"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary, field } = errorsOf(state, errors, { email: t.email, password: t.password });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      <TextField
        name="email"
        label={t.email}
        type="email"
        autoComplete="email"
        error={field("email")}
      />
      <TextField
        name="password"
        label={t.password}
        type="password"
        autoComplete="current-password"
        error={field("password")}
      />
      <div className="pt-2">
        <SubmitButton pending={pending} pendingLabel={common.sending}>
          {t.submit}
        </SubmitButton>
      </div>
    </form>
  );
}
