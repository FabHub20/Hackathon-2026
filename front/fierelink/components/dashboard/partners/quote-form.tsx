"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Sends the quoted amount to the partner by e-mail, with a fresh personal link. */
export function QuoteForm({
  action,
  defaultAmount,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  defaultAmount: string;
  t: Dictionary["partners"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  return (
    <CrudForm
      action={action}
      labels={{ quote_amount: t.quoteAmount }}
      errors={errors}
      errorTitle={common.errorSummary}
      submitLabel={t.sendQuote}
      pendingLabel={common.sending}
      doneMessage={(message) => (message === "no_email" ? t.quoteSentNoEmail : t.quoteSent)}
    >
      {(field) => (
        <TextField
          name="quote_amount"
          label={t.quoteAmount}
          inputMode="decimal"
          defaultValue={defaultAmount}
          error={field("quote_amount")}
        />
      )}
    </CrudForm>
  );
}
