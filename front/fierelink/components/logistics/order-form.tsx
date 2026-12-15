"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Fieldset, type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

export type OrderLabels = {
  legend: string;
  datesLegend: string;
  title: string;
  titleHint: string;
  category: string;
  status: string;
  supplier: string;
  noSupplier: string;
  zone: string;
  noZone: string;
  responsible: string;
  nobody: string;
  orderedAt: string;
  deliveryAt: string;
  returnAt: string;
  total: string;
  totalHint: string;
  optional: string;
};

/** An order to a supplier: what, from whom, for which zone, and its quote, delivery and return. */
export function OrderForm({
  action,
  order,
  categories,
  statuses,
  suppliers,
  zones,
  members,
  labels,
  errors,
  errorTitle,
  submitLabel,
  pendingLabel,
  doneMessage,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  order?: Schemas["OrderRead"];
  categories: Option[];
  statuses: Option[];
  suppliers: Option[];
  zones: Option[];
  members: Option[];
  labels: OrderLabels;
  errors: ErrorMessages;
  errorTitle: string;
  submitLabel: string;
  pendingLabel: string;
  doneMessage?: string;
}) {
  const day = (value?: string | null) => value?.slice(0, 10) ?? "";
  return (
    <CrudForm
      action={action}
      labels={{ title: labels.title, category: labels.category, total_amount: labels.total }}
      errors={errors}
      errorTitle={errorTitle}
      submitLabel={submitLabel}
      pendingLabel={pendingLabel}
      doneMessage={doneMessage}
    >
      {(field) => (
        <>
          <Fieldset legend={labels.legend}>
            <TextField
              name="title"
              label={labels.title}
              hint={labels.titleHint}
              defaultValue={order?.title}
              error={field("title")}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <SelectField
                name="category"
                label={labels.category}
                options={categories}
                defaultValue={order?.category ?? "drinks"}
                error={field("category")}
              />
              <SelectField
                name="status"
                label={labels.status}
                options={statuses}
                defaultValue={order?.status ?? "to_order"}
                error={field("status")}
              />
              <SelectField
                name="supplier_id"
                label={labels.supplier}
                options={[{ value: "", label: labels.noSupplier }, ...suppliers]}
                defaultValue={order?.supplier_id ?? ""}
                optionalLabel={labels.optional}
                error={field("supplier_id")}
              />
              <SelectField
                name="zone_id"
                label={labels.zone}
                options={[{ value: "", label: labels.noZone }, ...zones]}
                defaultValue={order?.zone_id ?? ""}
                optionalLabel={labels.optional}
                error={field("zone_id")}
              />
              <SelectField
                name="responsible_id"
                label={labels.responsible}
                options={[{ value: "", label: labels.nobody }, ...members]}
                defaultValue={order?.responsible_id ?? ""}
                optionalLabel={labels.optional}
                error={field("responsible_id")}
              />
              <TextField
                name="total_amount"
                label={labels.total}
                hint={labels.totalHint}
                inputMode="decimal"
                defaultValue={order?.total_amount ?? ""}
                optionalLabel={labels.optional}
                error={field("total_amount")}
              />
            </div>
          </Fieldset>
          <Fieldset legend={labels.datesLegend}>
            <div className="grid gap-6 sm:grid-cols-3">
              <TextField
                name="ordered_at"
                label={labels.orderedAt}
                type="date"
                defaultValue={day(order?.ordered_at)}
                optionalLabel={labels.optional}
                error={field("ordered_at")}
              />
              <TextField
                name="delivery_at"
                label={labels.deliveryAt}
                type="date"
                defaultValue={day(order?.delivery_at)}
                optionalLabel={labels.optional}
                error={field("delivery_at")}
              />
              <TextField
                name="return_at"
                label={labels.returnAt}
                type="date"
                defaultValue={day(order?.return_at)}
                optionalLabel={labels.optional}
                error={field("return_at")}
              />
            </div>
          </Fieldset>
        </>
      )}
    </CrudForm>
  );
}
