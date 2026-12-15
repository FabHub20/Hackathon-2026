"use client";

import { RecordManager, type RecordTexts } from "@/components/dashboard/record-manager";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

type Labels = {
  name: string;
  category: string;
  contactName: string;
  phone: string;
  email: string;
  optional: string;
};

/** Supplier records: they never log in, organizers keep their contact details up to date. */
export function SupplierManager({
  suppliers,
  categories,
  onCreate,
  onUpdate,
  onDelete,
  labels,
  texts,
  errors,
}: {
  suppliers: Schemas["SupplierRead"][];
  categories: Option[];
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  labels: Labels;
  texts: RecordTexts;
  errors: ErrorMessages;
}) {
  const categoryLabel = new Map(categories.map((option) => [option.value, option.label]));
  return (
    <RecordManager
      formId="supplier"
      items={suppliers}
      title={(supplier) => supplier.name}
      details={(supplier) => (
        <dl className="grid gap-2 text-lg sm:grid-cols-2">
          <div>
            <dt className="font-semibold">{labels.category}</dt>
            <dd>{categoryLabel.get(supplier.category)}</dd>
          </div>
          {supplier.contact_name && (
            <div>
              <dt className="font-semibold">{labels.contactName}</dt>
              <dd>{supplier.contact_name}</dd>
            </div>
          )}
          {supplier.phone && (
            <div>
              <dt className="font-semibold">{labels.phone}</dt>
              <dd>
                <a href={`tel:${supplier.phone.replace(/[^+\d]/g, "")}`} className="underline">
                  {supplier.phone}
                </a>
              </dd>
            </div>
          )}
          {supplier.email && (
            <div>
              <dt className="font-semibold">{labels.email}</dt>
              <dd className="break-words">
                <a href={`mailto:${supplier.email}`} className="underline">
                  {supplier.email}
                </a>
              </dd>
            </div>
          )}
        </dl>
      )}
      onCreate={onCreate}
      onUpdate={onUpdate}
      onDelete={onDelete}
      labels={{
        name: labels.name,
        category: labels.category,
        contact_name: labels.contactName,
        phone: labels.phone,
        email: labels.email,
      }}
      targets={{ name: "supplier-name", category: "supplier-category" }}
      texts={texts}
      errors={errors}
      renderFields={(editing, field) => (
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField
            name="name"
            id="supplier-name"
            label={labels.name}
            defaultValue={editing?.name}
            error={field("name")}
          />
          <SelectField
            name="category"
            id="supplier-category"
            label={labels.category}
            options={categories}
            defaultValue={editing?.category ?? "other"}
            error={field("category")}
          />
          <TextField
            name="contact_name"
            id="supplier-contact"
            label={labels.contactName}
            autoComplete="off"
            defaultValue={editing?.contact_name ?? ""}
            optionalLabel={labels.optional}
            error={field("contact_name")}
          />
          <TextField
            name="phone"
            id="supplier-phone"
            label={labels.phone}
            type="tel"
            autoComplete="off"
            defaultValue={editing?.phone ?? ""}
            optionalLabel={labels.optional}
            error={field("phone")}
          />
          <TextField
            name="email"
            id="supplier-email"
            label={labels.email}
            type="email"
            autoComplete="off"
            defaultValue={editing?.email ?? ""}
            optionalLabel={labels.optional}
            error={field("email")}
          />
        </div>
      )}
    />
  );
}
