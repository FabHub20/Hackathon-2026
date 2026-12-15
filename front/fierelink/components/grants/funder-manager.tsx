"use client";

import { RecordManager, type RecordTexts } from "@/components/dashboard/record-manager";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, SelectField, TextArea, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

type Labels = { name: string; type: string; contact: string; portalUrl: string; optional: string; newTab: string };

/** Funders: public bodies, private foundations, European programmes. */
export function FunderManager({
  funders,
  types,
  onCreate,
  onUpdate,
  onDelete,
  labels,
  texts,
  errors,
}: {
  funders: Schemas["FunderRead"][];
  types: Option[];
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  labels: Labels;
  texts: RecordTexts;
  errors: ErrorMessages;
}) {
  const typeLabel = new Map(types.map((option) => [option.value, option.label]));
  return (
    <RecordManager
      formId="funder"
      items={funders}
      title={(funder) => funder.name}
      details={(funder) => (
        <div className="space-y-2 text-lg">
          <p>{typeLabel.get(funder.type)}</p>
          {funder.contact && <p className="whitespace-pre-line">{funder.contact}</p>}
          {funder.portal_url && (
            <p>
              <a href={funder.portal_url} target="_blank" rel="noreferrer" className="underline">
                {labels.portalUrl} <span className="sr-only">{labels.newTab}</span>
              </a>
            </p>
          )}
        </div>
      )}
      onCreate={onCreate}
      onUpdate={onUpdate}
      onDelete={onDelete}
      labels={{ name: labels.name, type: labels.type, contact: labels.contact, portal_url: labels.portalUrl }}
      targets={{ name: "funder-name", type: "funder-type", contact: "funder-contact", portal_url: "funder-url" }}
      texts={texts}
      errors={errors}
      renderFields={(editing, field) => (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField name="name" id="funder-name" label={labels.name} defaultValue={editing?.name} error={field("name")} />
            <SelectField
              name="type"
              id="funder-type"
              label={labels.type}
              options={types}
              defaultValue={editing?.type ?? "public"}
              error={field("type")}
            />
          </div>
          <TextArea
            name="contact"
            id="funder-contact"
            label={labels.contact}
            rows={3}
            defaultValue={editing?.contact ?? ""}
            optionalLabel={labels.optional}
            error={field("contact")}
          />
          <TextField
            name="portal_url"
            id="funder-url"
            label={labels.portalUrl}
            type="url"
            placeholder="https://"
            defaultValue={editing?.portal_url ?? ""}
            optionalLabel={labels.optional}
            error={field("portal_url")}
          />
        </>
      )}
    />
  );
}
