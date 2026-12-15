"use client";

import { useState } from "react";

import { ConsentFieldset } from "@/components/forms/consent-fieldset";
import { SuccessPanel } from "@/components/forms/success-panel";
import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Honeypot, TextField } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatMoney } from "@/lib/i18n/format";

const MAX_ENTRIES = 20;

export function BookingForm({
  action,
  t,
  common,
  errors,
  entryFee,
  locale,
  privacyHref,
  privacyLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  t: Dictionary["bookingForm"];
  common: Dictionary["common"];
  errors: ErrorMessages;
  entryFee: number;
  locale: Locale;
  privacyHref: string;
  privacyLabel: string;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const [quantity, setQuantity] = useState("1");
  const labels: Record<string, string> = {
    full_name: t.fullName,
    email: t.email,
    quantity: t.quantity,
    consent: common.consent,
  };
  const { summary, field } = errorsOf(state, errors, labels);
  const entries = Number(quantity);
  const validQuantity = Number.isInteger(entries) && entries >= 1 && entries <= MAX_ENTRIES;

  if (state.status === "success") {
    return <SuccessPanel title={common.checkEmailTitle} text={common.checkEmailText} />;
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      <div className="space-y-6">
        <TextField name="full_name" label={t.fullName} autoComplete="name" error={field("full_name")} />
        <TextField name="email" label={t.email} type="email" autoComplete="email" error={field("email")} />
        <TextField
          name="quantity"
          label={t.quantity}
          hint={t.quantityHint}
          type="number"
          min={1}
          max={MAX_ENTRIES}
          inputMode="numeric"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          error={field("quantity")}
        />
        <p className="text-xl font-bold text-text-dark" aria-live="polite">
          {validQuantity && fill(t.total, { amount: formatMoney(entryFee * entries, locale) })}
        </p>
        <p className="text-lg">{t.pendingNote}</p>
      </div>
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
