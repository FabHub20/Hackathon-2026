"use client";

import { ConsentFieldset } from "@/components/forms/consent-fieldset";
import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { TextField } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function AcceptInvitationForm({
  action,
  token,
  t,
  common,
  errors,
  privacyHref,
  privacyLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  token: string;
  t: Dictionary["invitation"];
  common: Dictionary["common"];
  errors: ErrorMessages;
  privacyHref: string;
  privacyLabel: string;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary, field } = errorsOf(state, errors, {
    full_name: t.fullName,
    email: t.email,
    password: t.password,
    password_confirm: t.passwordConfirm,
    consent: common.consent,
  });
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-6">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      <input type="hidden" name="token" value={token} />
      <TextField name="full_name" label={t.fullName} autoComplete="name" error={field("full_name")} />
      <TextField
        name="email"
        label={t.email}
        hint={t.emailHint}
        type="email"
        autoComplete="email"
        optionalLabel={common.optional}
        error={field("email")}
      />
      <TextField
        name="password"
        label={t.password}
        hint={t.passwordHint}
        type="password"
        autoComplete="new-password"
        minLength={10}
        error={field("password")}
      />
      <TextField
        name="password_confirm"
        label={t.passwordConfirm}
        type="password"
        autoComplete="new-password"
        error={field("password_confirm")}
      />
      <ConsentFieldset
        legend={t.consentTitle}
        label={common.consent}
        hint={common.consentHint}
        newTab={common.newTab}
        privacyHref={privacyHref}
        privacyLabel={privacyLabel}
        error={field("consent")}
      />
      <SubmitButton pending={pending} pendingLabel={common.sending}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}
