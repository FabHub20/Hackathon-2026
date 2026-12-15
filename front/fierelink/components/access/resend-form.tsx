"use client";

import { SuccessPanel } from "@/components/forms/success-panel";
import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Honeypot, type Option, SelectField, TextField } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function ResendForm({
  action,
  kind,
  fairs,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  kind: string;
  fairs: Option[];
  t: Dictionary["access"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary, field } = errorsOf(state, errors, {
    fair_slug: t.resendFair,
    email: t.resendEmail,
  });

  if (state.status === "success") return <SuccessPanel title={t.resendTitle} text={t.resendDone} />;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      <input type="hidden" name="kind" value={kind} />
      <SelectField name="fair_slug" label={t.resendFair} options={fairs} error={field("fair_slug")} />
      <TextField name="email" label={t.resendEmail} type="email" autoComplete="email" error={field("email")} />
      <Honeypot label={common.honeypot} />
      <SubmitButton pending={pending} pendingLabel={common.sending}>
        {t.resendSubmit}
      </SubmitButton>
    </form>
  );
}
