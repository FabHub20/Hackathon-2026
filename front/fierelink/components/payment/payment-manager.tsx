"use client";

import { StatusBadge, type BadgeTone } from "@/components/dashboard/shell";
import { RecordManager, type RecordTexts } from "@/components/dashboard/record-manager";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

export type PaymentRow = Schemas["PaymentRead"] & {
  /** What was paid, already worded on the server ("Stand — Bois & Co, Festa 2027"). */
  label: string;
  amountText: string;
  receivedText: string | null;
};

type Labels = {
  payable: string;
  payableHint: string;
  amount: string;
  method: string;
  status: string;
  reference: string;
  referenceHint: string;
  receivedAt: string;
  cashedAt: string;
  optional: string;
};

const tones: Record<Schemas["PaymentStatus"], BadgeTone> = {
  pending: "warning",
  paid: "success",
  failed: "danger",
  refunded: "neutral",
};

/** Payments received: Klarna ones come by themselves, cheques and transfers are typed in. */
export function PaymentManager({
  payments,
  payables,
  methods,
  statuses,
  onCreate,
  onUpdate,
  onDelete,
  labels,
  texts,
  errors,
}: {
  payments: PaymentRow[];
  payables: Option[];
  methods: Option[];
  statuses: Option[];
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  labels: Labels;
  texts: RecordTexts;
  errors: ErrorMessages;
}) {
  const methodLabel = new Map(methods.map((option) => [option.value, option.label]));
  const statusLabel = new Map(statuses.map((option) => [option.value, option.label]));
  const day = (value?: string | null) => value?.slice(0, 10) ?? "";
  return (
    <RecordManager
      formId="payment"
      items={payments}
      title={(payment) => `${payment.label} — ${payment.amountText}`}
      badge={(payment) => (
        <StatusBadge tone={tones[payment.status]}>{statusLabel.get(payment.status)}</StatusBadge>
      )}
      details={(payment) => (
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-lg">
          <li>{methodLabel.get(payment.method)}</li>
          {payment.reference && <li>{`${labels.reference} : ${payment.reference}`}</li>}
          {payment.receivedText && <li>{`${labels.receivedAt} : ${payment.receivedText}`}</li>}
        </ul>
      )}
      onCreate={onCreate}
      onUpdate={onUpdate}
      onDelete={onDelete}
      labels={{ payable: labels.payable, amount: labels.amount, method: labels.method, status: labels.status }}
      targets={{ payable: "payment-payable", amount: "payment-amount", method: "payment-method", status: "payment-status" }}
      texts={texts}
      errors={errors}
      renderFields={(editing, field) => (
        <>
          {!editing && (
            <>
              <SelectField
                name="payable"
                id="payment-payable"
                label={labels.payable}
                hint={labels.payableHint}
                options={payables}
                error={field("payable")}
              />
              <div className="grid gap-6 sm:grid-cols-2">
                <TextField
                  name="amount"
                  id="payment-amount"
                  label={labels.amount}
                  inputMode="decimal"
                  error={field("amount")}
                />
                <SelectField
                  name="method"
                  id="payment-method"
                  label={labels.method}
                  // Klarna payments are recorded by the payment page itself.
                  options={methods.filter((option) => option.value !== "klarna")}
                  defaultValue="cheque"
                  error={field("method")}
                />
              </div>
            </>
          )}
          <div className="grid gap-6 sm:grid-cols-2">
            <SelectField
              name="status"
              id="payment-status"
              label={labels.status}
              options={statuses}
              defaultValue={editing?.status ?? "paid"}
              error={field("status")}
            />
            <TextField
              name="reference"
              id="payment-reference"
              label={labels.reference}
              hint={labels.referenceHint}
              defaultValue={editing?.reference ?? ""}
              optionalLabel={labels.optional}
              error={field("reference")}
            />
            <TextField
              name="received_at"
              id="payment-received"
              label={labels.receivedAt}
              type="date"
              defaultValue={day(editing?.received_at)}
              optionalLabel={labels.optional}
              error={field("received_at")}
            />
            <TextField
              name="cashed_at"
              id="payment-cashed"
              label={labels.cashedAt}
              type="date"
              defaultValue={day(editing?.cashed_at)}
              optionalLabel={labels.optional}
              error={field("cashed_at")}
            />
          </div>
        </>
      )}
    />
  );
}
