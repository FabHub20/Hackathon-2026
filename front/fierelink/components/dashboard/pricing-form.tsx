"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Fieldset, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function PricingForm({
  action,
  pricing,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  pricing?: Schemas["FairPricingRead"];
  t: Dictionary["dashboard"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const labels: Record<string, string> = {
    base_fee: t.baseFee,
    base_meters: t.baseMeters,
    extra_meter_fee: t.extraMeterFee,
    electricity_fee: t.electricityFee,
    entry_fee: t.entryFee,
    payment_cashing_date: t.paymentCashingDate,
  };

  return (
    <CrudForm
      action={action}
      labels={labels}
      errors={errors}
      errorTitle={common.errorSummary}
      submitLabel={common.save}
      pendingLabel={common.sending}
      doneMessage={t.pricingSaved}
    >
      {(field) => (
        <Fieldset legend={t.pricingTitle}>
          <p className="text-base text-text-body">{t.pricingFormula}</p>
          <div className="grid gap-6 sm:grid-cols-3">
            <TextField
              name="base_fee"
              label={t.baseFee}
              inputMode="decimal"
              defaultValue={pricing?.base_fee ?? "50"}
              error={field("base_fee")}
            />
            <TextField
              name="base_meters"
              label={t.baseMeters}
              inputMode="decimal"
              defaultValue={pricing?.base_meters ?? "3"}
              error={field("base_meters")}
            />
            <TextField
              name="extra_meter_fee"
              label={t.extraMeterFee}
              inputMode="decimal"
              defaultValue={pricing?.extra_meter_fee ?? "10"}
              error={field("extra_meter_fee")}
            />
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            <TextField
              name="electricity_fee"
              label={t.electricityFee}
              hint={t.electricityFeeHint}
              inputMode="decimal"
              defaultValue={pricing?.electricity_fee ?? "0"}
              error={field("electricity_fee")}
            />
            <TextField
              name="entry_fee"
              label={t.entryFee}
              inputMode="decimal"
              defaultValue={pricing?.entry_fee ?? "3"}
              error={field("entry_fee")}
            />
            <TextField
              name="payment_cashing_date"
              label={t.paymentCashingDate}
              type="date"
              defaultValue={pricing?.payment_cashing_date ?? ""}
              optionalLabel={common.optional}
              error={field("payment_cashing_date")}
            />
          </div>
        </Fieldset>
      )}
    </CrudForm>
  );
}
