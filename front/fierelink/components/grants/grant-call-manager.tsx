"use client";

import { RecordManager, type RecordTexts } from "@/components/dashboard/record-manager";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, TextArea, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

type Labels = {
  title: string;
  opensAt: string;
  deadline: string;
  maxAmount: string;
  requiredDocuments: string;
  requiredDocumentsHint: string;
  notes: string;
  optional: string;
  noDocumentTypes: string;
};

/** Calls for projects of one funder, with the documents each one asks for. */
export function GrantCallManager({
  funderId,
  calls,
  documentTypes,
  onCreate,
  onUpdate,
  onDelete,
  labels,
  texts,
  errors,
  formatDay,
  formatAmount,
}: {
  funderId: string;
  calls: Schemas["GrantCallRead"][];
  documentTypes: Option[];
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  labels: Labels;
  texts: RecordTexts;
  errors: ErrorMessages;
  /** Already formatted on the server, keyed by call id. */
  formatDay: Record<string, string>;
  formatAmount: Record<string, string>;
}) {
  const typeLabel = new Map(documentTypes.map((option) => [option.value, option.label]));
  const prefix = `call-${funderId}`;
  return (
    <RecordManager
      formId={prefix}
      items={calls}
      title={(call) => call.title}
      details={(call) => (
        <div className="space-y-2 text-lg">
          {formatDay[call.id] && (
            <p>
              <span className="font-semibold">{labels.deadline} :</span> {formatDay[call.id]}
            </p>
          )}
          {formatAmount[call.id] && (
            <p>
              <span className="font-semibold">{labels.maxAmount} :</span> {formatAmount[call.id]}
            </p>
          )}
          {call.required_document_type_ids.length > 0 && (
            <p>
              <span className="font-semibold">{labels.requiredDocuments} :</span>{" "}
              {call.required_document_type_ids.map((id) => typeLabel.get(id) ?? "?").join(", ")}
            </p>
          )}
          {call.notes && <p className="whitespace-pre-line">{call.notes}</p>}
        </div>
      )}
      onCreate={onCreate}
      onUpdate={onUpdate}
      onDelete={onDelete}
      labels={{ title: labels.title, deadline: labels.deadline, max_amount: labels.maxAmount }}
      targets={{ title: `${prefix}-title`, deadline: `${prefix}-deadline`, max_amount: `${prefix}-max` }}
      texts={texts}
      errors={errors}
      renderFields={(editing, field) => (
        <>
          <TextField
            name="title"
            id={`${prefix}-title`}
            label={labels.title}
            defaultValue={editing?.title}
            error={field("title")}
          />
          <div className="grid gap-6 sm:grid-cols-3">
            <TextField
              name="opens_at"
              id={`${prefix}-opens`}
              label={labels.opensAt}
              type="date"
              defaultValue={editing?.opens_at?.slice(0, 10) ?? ""}
              optionalLabel={labels.optional}
              error={field("opens_at")}
            />
            <TextField
              name="deadline"
              id={`${prefix}-deadline`}
              label={labels.deadline}
              type="date"
              defaultValue={editing?.deadline ?? ""}
              optionalLabel={labels.optional}
              error={field("deadline")}
            />
            <TextField
              name="max_amount"
              id={`${prefix}-max`}
              label={labels.maxAmount}
              inputMode="decimal"
              defaultValue={editing?.max_amount ?? ""}
              optionalLabel={labels.optional}
              error={field("max_amount")}
            />
          </div>
          <fieldset className="space-y-3">
            <legend className="text-lg font-semibold text-text-dark">{labels.requiredDocuments}</legend>
            <p className="text-base">{labels.requiredDocumentsHint}</p>
            {documentTypes.length === 0 && <p className="text-base">{labels.noDocumentTypes}</p>}
            {documentTypes.map((type) => (
              <div key={type.value} className="flex items-start gap-3">
                <input
                  id={`${prefix}-doc-${type.value}`}
                  type="checkbox"
                  name="required_document_type_ids"
                  value={type.value}
                  defaultChecked={editing?.required_document_type_ids.includes(type.value)}
                  className="mt-1 size-7 shrink-0 accent-primary"
                />
                <label htmlFor={`${prefix}-doc-${type.value}`} className="text-lg">
                  {type.label}
                </label>
              </div>
            ))}
          </fieldset>
          <TextArea
            name="notes"
            id={`${prefix}-notes`}
            label={labels.notes}
            rows={3}
            defaultValue={editing?.notes ?? ""}
            optionalLabel={labels.optional}
            error={field("notes")}
          />
        </>
      )}
    />
  );
}
