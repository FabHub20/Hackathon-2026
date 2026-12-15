"use client";

import Link from "next/link";

import { CrudForm } from "@/components/dashboard/crud-form";
import { EditableList, ItemActions } from "@/components/dashboard/editable-list";
import { DetailCard, EmptyState } from "@/components/dashboard/shell";
import { Fieldset, TextArea, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { fill } from "@/lib/i18n/format";

import type { SurveyDict } from "./questions-editor";

type Template = Schemas["SurveyTemplateRead"];

/** Survey templates of the association; their questions are edited on each template's page. */
export function TemplatesManager({
  templates,
  baseHref,
  onSave,
  onDelete,
  dict,
}: {
  templates: Template[];
  /** Address of the templates list; each template's page is below it. */
  baseHref: string;
  onSave: (templateId: string | null, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (templateId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  dict: SurveyDict;
}) {
  const t = dict.surveysAdmin;
  const labels = { name: t.templateName, description: t.templateDescription };
  return (
    <EditableList<Template>
      cancelLabel={dict.dashboard.cancel}
      renderList={(edit) =>
        templates.length === 0 ? (
          <EmptyState message={t.noTemplates} />
        ) : (
          <ul className="space-y-4">
            {templates.map((template) => (
              <li key={template.id}>
                <DetailCard
                  title={template.name}
                  actions={
                    <ItemActions
                      name={template.name}
                      onEdit={() => edit(template)}
                      deleteAction={onDelete.bind(null, template.id)}
                      labels={{
                        edit: dict.dashboard.edit,
                        delete: dict.dashboard.delete,
                        deleted: t.templateDeleted,
                        sending: dict.common.sending,
                        errorSummary: dict.common.errorSummary,
                      }}
                      errors={dict.errors}
                    />
                  }
                >
                  <div className="space-y-3 text-lg">
                    {template.description && <p className="whitespace-pre-line">{template.description}</p>}
                    <p>
                      <Link
                        href={`${baseHref}/${template.id}`}
                        className="inline-flex min-h-12 items-center text-primary underline"
                      >
                        {fill(t.openTemplate, { name: template.name })}
                      </Link>
                    </p>
                  </div>
                </DetailCard>
              </li>
            ))}
          </ul>
        )
      }
      renderForm={(editing, cancel, formKey) => (
        <CrudForm
          key={formKey}
          action={onSave.bind(null, editing?.id ?? null)}
          labels={labels}
          targets={{ name: "template_name", description: "template_description" }}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
          submitLabel={editing ? dict.common.save : t.addTemplate}
          pendingLabel={dict.common.sending}
          doneMessage={t.templateSaved}
          extraActions={cancel}
          resetOnSuccess={!editing}
        >
          {(field) => (
            <Fieldset legend={editing ? t.editTemplate : t.addTemplate}>
              <TextField
                name="name"
                id="template_name"
                label={t.templateName}
                defaultValue={editing?.name ?? ""}
                error={field("name")}
              />
              <TextArea
                name="description"
                id="template_description"
                label={t.templateDescription}
                defaultValue={editing?.description ?? ""}
                optionalLabel={dict.common.optional}
                error={field("description")}
              />
            </Fieldset>
          )}
        </CrudForm>
      )}
    />
  );
}
