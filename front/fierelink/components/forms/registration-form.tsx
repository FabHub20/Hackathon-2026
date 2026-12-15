"use client";

import { ConsentFieldset } from "@/components/forms/consent-fieldset";
import {
  type RegistrationTexts,
  RegistrationFieldsets,
  registrationLabels,
} from "@/components/forms/registration-fieldsets";
import { SuccessPanel } from "@/components/forms/success-panel";
import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Honeypot, TextField } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function RegistrationForm({
  action,
  texts,
  common,
  errors,
  privacyHref,
  privacyLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  texts: RegistrationTexts;
  common: Dictionary["common"];
  errors: ErrorMessages;
  privacyHref: string;
  privacyLabel: string;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const t = texts.form;
  const labels = { ...registrationLabels(t), consent: common.consent };
  const { summary, field } = errorsOf(state, errors, labels);

  if (state.status === "success") {
    return <SuccessPanel title={common.checkEmailTitle} text={common.checkEmailText} />;
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      <RegistrationFieldsets
        texts={texts}
        error={field}
        activityExtra={
          <TextField
            name="quality_labels"
            label={t.qualityLabels}
            hint={t.qualityLabelsHint}
            optionalLabel={texts.optional}
            error={field("quality_labels")}
          />
        }
      >
        <TextField
          name="company_name"
          label={t.companyName}
          autoComplete="organization"
          error={field("company_name")}
        />
        <TextField
          name="email"
          label={t.email}
          hint={t.emailHint}
          type="email"
          autoComplete="email"
          error={field("email")}
        />
      </RegistrationFieldsets>
      <ConsentFieldset
        legend={t.consentTitle}
        label={common.consent}
        hint={common.consentHint}
        newTab={common.newTab}
        privacyHref={privacyHref}
        privacyLabel={privacyLabel}
        error={field("consent")}
      />
      <Honeypot label={common.honeypot} />
      <SubmitButton pending={pending} pendingLabel={common.sending}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}
