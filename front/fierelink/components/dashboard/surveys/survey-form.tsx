"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import { LocalizedFields } from "@/components/dashboard/localized-fields";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Fieldset, type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { toLocalInput } from "@/lib/datetime";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Settings of a survey; on creation, also the template whose questions are copied. */
export function SurveyForm({
  action,
  survey,
  templates,
  statuses,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  survey: Schemas["SurveyRead"] | null;
  /** Given only when creating: a template cannot be applied afterwards. */
  templates?: Option[];
  statuses: Option[];
  t: Dictionary["surveysAdmin"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const labels = {
    template_id: t.template,
    title_fr: t.titleFr,
    title_it: t.titleIt,
    title_co: t.titleCo,
    public_slug: t.slug,
    status: t.status,
    opens_at: t.opensAt,
    closes_at: t.closesAt,
  };
  return (
    <CrudForm
      action={action}
      labels={labels}
      errors={errors}
      errorTitle={common.errorSummary}
      submitLabel={survey ? common.save : t.create}
      pendingLabel={common.sending}
      doneMessage={t.saved}
      resetOnSuccess={!survey}
    >
      {(field) => (
        <Fieldset legend={survey ? t.settingsTitle : t.createTitle}>
          {templates && (
            <SelectField
              name="template_id"
              label={t.template}
              hint={t.templateHint}
              options={[{ value: "", label: t.noTemplate }, ...templates]}
              defaultValue=""
              optionalLabel={common.optional}
              error={field("template_id")}
            />
          )}
          <LocalizedFields
            prefix="title"
            labels={{ fr: t.titleFr, it: t.titleIt, co: t.titleCo }}
            values={survey?.title}
            optionalLabel={common.optional}
            field={field}
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              name="public_slug"
              label={t.slug}
              hint={t.slugHint}
              autoComplete="off"
              spellCheck={false}
              defaultValue={survey?.public_slug ?? ""}
              error={field("public_slug")}
            />
            <SelectField
              name="status"
              label={t.status}
              options={statuses}
              defaultValue={survey?.status ?? "draft"}
              error={field("status")}
            />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              name="opens_at"
              label={t.opensAt}
              hint={t.datesHint}
              type="datetime-local"
              defaultValue={survey?.opens_at ? toLocalInput(survey.opens_at) : ""}
              optionalLabel={common.optional}
              error={field("opens_at")}
            />
            <TextField
              name="closes_at"
              label={t.closesAt}
              hint={t.datesHint}
              type="datetime-local"
              defaultValue={survey?.closes_at ? toLocalInput(survey.closes_at) : ""}
              optionalLabel={common.optional}
              error={field("closes_at")}
            />
          </div>
        </Fieldset>
      )}
    </CrudForm>
  );
}
