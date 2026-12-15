"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";

/** Cheque, transfer or cash received by an organizer; the amount defaults to what is due. */
export function PaymentForm({
  action,
  idPrefix,
  dueAmount,
  methods,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  /** Distinct ids when the page lists several payment forms. */
  idPrefix: string;
  /** Formatted amount due, or undefined when nothing is due yet. */
  dueAmount?: string;
  methods: Option[];
  t: Dictionary["payments"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const ids = {
    method: `${idPrefix}-method`,
    reference: `${idPrefix}-reference`,
    amount: `${idPrefix}-amount`,
  };
  return (
    <CrudForm
      action={action}
      labels={{ method: t.method, reference: t.reference, amount: t.amount }}
      targets={ids}
      errors={errors}
      errorTitle={common.errorSummary}
      submitLabel={t.record}
      pendingLabel={common.sending}
      doneMessage={t.recorded}
      // Once paid, the page shows the payment instead of this form.
      removesItself
    >
      {(field) => (
        <div className="grid gap-6 sm:grid-cols-3">
          <SelectField
            name="method"
            id={ids.method}
            label={t.method}
            options={methods}
            error={field("method")}
          />
          <TextField
            name="reference"
            id={ids.reference}
            label={t.reference}
            hint={t.referenceHint}
            optionalLabel={common.optional}
            error={field("reference")}
          />
          <TextField
            name="amount"
            id={ids.amount}
            label={t.amount}
            hint={dueAmount ? fill(t.amountHint, { amount: dueAmount }) : undefined}
            inputMode="decimal"
            optionalLabel={dueAmount ? common.optional : undefined}
            error={field("amount")}
          />
        </div>
      )}
    </CrudForm>
  );
}
