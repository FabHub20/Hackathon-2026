"use client";

import { StatusBadge } from "@/components/dashboard/shell";
import { RecordManager, type RecordTexts } from "@/components/dashboard/record-manager";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { CheckboxField, type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

type Labels = {
  code: string;
  codeHint: string;
  labelFr: string;
  labelIt: string;
  labelCo: string;
  appliesTo: string;
  required: string;
  hasExpiry: string;
  optional: string;
};

/** The documents an association asks for: exhibitors' files, or its own administrative papers. */
export function DocumentTypeManager({
  types,
  scopes,
  onCreate,
  onUpdate,
  onDelete,
  labels,
  texts,
  errors,
  locale,
}: {
  types: Schemas["DocumentTypeRead"][];
  scopes: Option[];
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  labels: Labels;
  texts: RecordTexts;
  errors: ErrorMessages;
  locale: string;
}) {
  const scopeLabel = new Map(scopes.map((option) => [option.value, option.label]));
  const name = (type: Schemas["DocumentTypeRead"]) =>
    type.label[locale as "fr"] ?? type.label.fr ?? Object.values(type.label)[0] ?? type.code;
  return (
    <RecordManager
      formId="document-type"
      items={types}
      title={name}
      badge={(type) => <StatusBadge>{scopeLabel.get(type.applies_to)}</StatusBadge>}
      details={(type) => (
        <ul className="flex flex-wrap gap-3 text-lg">
          <li>{type.code}</li>
          {type.required && <li>· {labels.required}</li>}
          {type.has_expiry && <li>· {labels.hasExpiry}</li>}
        </ul>
      )}
      onCreate={onCreate}
      onUpdate={onUpdate}
      onDelete={onDelete}
      labels={{ code: labels.code, label_fr: labels.labelFr, applies_to: labels.appliesTo }}
      targets={{ code: "document-type-code", label_fr: "document-type-fr", applies_to: "document-type-scope" }}
      texts={texts}
      errors={errors}
      renderFields={(editing, field) => (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              name="code"
              id="document-type-code"
              label={labels.code}
              hint={labels.codeHint}
              defaultValue={editing?.code}
              error={field("code")}
            />
            <SelectField
              name="applies_to"
              id="document-type-scope"
              label={labels.appliesTo}
              options={scopes}
              defaultValue={editing?.applies_to ?? "organization"}
              error={field("applies_to")}
            />
            <TextField
              name="label_fr"
              id="document-type-fr"
              label={labels.labelFr}
              defaultValue={editing?.label.fr ?? ""}
              error={field("label_fr")}
            />
            <TextField
              name="label_it"
              id="document-type-it"
              label={labels.labelIt}
              defaultValue={editing?.label.it ?? ""}
              optionalLabel={labels.optional}
            />
            <TextField
              name="label_co"
              id="document-type-co"
              label={labels.labelCo}
              defaultValue={editing?.label.co ?? ""}
              optionalLabel={labels.optional}
            />
          </div>
          <CheckboxField
            name="required"
            id="document-type-required"
            label={labels.required}
            defaultChecked={editing?.required ?? true}
          />
          <CheckboxField
            name="has_expiry"
            id="document-type-expiry"
            label={labels.hasExpiry}
            defaultChecked={editing?.has_expiry ?? false}
          />
        </>
      )}
    />
  );
}
