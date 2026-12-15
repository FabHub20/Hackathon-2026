"use client";

import { RecordManager, type RecordTexts } from "@/components/dashboard/record-manager";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

export type OrderLineRow = Schemas["OrderLineRead"] & { summary: string };

type Labels = { label: string; quantity: string; unit: string; unitHint: string; unitPrice: string; optional: string };

/** Lines of an order: what is ordered, how much, at which unit price. */
export function OrderLineManager({
  lines,
  onCreate,
  onUpdate,
  onDelete,
  labels,
  texts,
  errors,
}: {
  lines: OrderLineRow[];
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  labels: Labels;
  texts: RecordTexts;
  errors: ErrorMessages;
}) {
  return (
    <RecordManager
      formId="order-line"
      items={lines}
      title={(line) => line.label}
      details={(line) => <p className="text-lg">{line.summary}</p>}
      onCreate={onCreate}
      onUpdate={onUpdate}
      onDelete={onDelete}
      labels={{ label: labels.label, quantity: labels.quantity, unit_price: labels.unitPrice }}
      targets={{ label: "line-label", quantity: "line-quantity", unit_price: "line-price" }}
      texts={texts}
      errors={errors}
      renderFields={(editing, field) => (
        <>
          <TextField name="label" id="line-label" label={labels.label} defaultValue={editing?.label} error={field("label")} />
          <div className="grid gap-6 sm:grid-cols-3">
            <TextField
              name="quantity"
              id="line-quantity"
              label={labels.quantity}
              inputMode="decimal"
              defaultValue={editing?.quantity ?? "1"}
              error={field("quantity")}
            />
            <TextField
              name="unit"
              id="line-unit"
              label={labels.unit}
              hint={labels.unitHint}
              defaultValue={editing?.unit ?? ""}
              optionalLabel={labels.optional}
              error={field("unit")}
            />
            <TextField
              name="unit_price"
              id="line-price"
              label={labels.unitPrice}
              inputMode="decimal"
              defaultValue={editing?.unit_price ?? ""}
              error={field("unit_price")}
            />
          </div>
        </>
      )}
    />
  );
}
