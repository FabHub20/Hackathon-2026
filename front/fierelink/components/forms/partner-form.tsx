"use client";

import { ConsentFieldset } from "@/components/forms/consent-fieldset";
import { SuccessPanel } from "@/components/forms/success-panel";
import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import {
  CheckboxField,
  Fieldset,
  Honeypot,
  type Option,
  SelectField,
  TextArea,
  TextField,
} from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function PartnerForm({
  action,
  t,
  common,
  errors,
  offerOptions,
  typeOptions,
  privacyHref,
  privacyLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  t: Dictionary["partnerForm"];
  common: Dictionary["common"];
  errors: ErrorMessages;
  offerOptions: Option[];
  typeOptions: Option[];
  privacyHref: string;
  privacyLabel: string;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const labels: Record<string, string> = {
    offer_code: t.offer,
    type: t.type,
    company_name: t.companyName,
    contact_name: t.contactName,
    email: t.email,
    phone: t.phone,
    address: t.address,
    message: t.message,
    consent: common.consent,
  };
  const { summary, field } = errorsOf(state, errors, labels);
  const optional = common.optional;

  if (state.status === "success") {
    return <SuccessPanel title={common.checkEmailTitle} text={common.checkEmailText} />;
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      <Fieldset legend={t.offers}>
        <SelectField name="offer_code" label={t.offer} options={offerOptions} optionalLabel={optional} error={field("offer_code")} />
        <SelectField name="type" label={t.type} options={typeOptions} error={field("type")} />
      </Fieldset>
      <Fieldset legend={t.company}>
        <TextField name="company_name" label={t.companyName} autoComplete="organization" error={field("company_name")} />
        <TextField name="contact_name" label={t.contactName} autoComplete="name" error={field("contact_name")} />
        <TextField name="email" label={t.email} type="email" autoComplete="email" error={field("email")} />
        <TextField name="phone" label={t.phone} type="tel" autoComplete="tel" optionalLabel={optional} error={field("phone")} />
        <TextField name="address" label={t.address} autoComplete="street-address" optionalLabel={optional} error={field("address")} />
        <CheckboxField name="is_institution" label={t.isInstitution} />
        <TextArea name="message" label={t.message} optionalLabel={optional} error={field("message")} />
      </Fieldset>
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
