"use client";

import type { ReactNode } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import { LocalizedFields } from "@/components/dashboard/localized-fields";
import { CheckboxField, Fieldset, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { questionTypes, statKeys } from "@/lib/enums";

import type { SurveyDict } from "./questions-editor";

/** Create or edit one question: answer type, wording in each language and statistics key. */
export function QuestionForm({
  action,
  question,
  nextPosition,
  extraActions,
  dict,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  question: Schemas["SurveyQuestionRead"] | null;
  nextPosition: number;
  extraActions?: ReactNode;
  dict: SurveyDict;
}) {
  const t = dict.surveysAdmin;
  const labels = {
    type: t.questionType,
    label_fr: t.labelFr,
    label_it: t.labelIt,
    label_co: t.labelCo,
    help_fr: t.helpFr,
    help_it: t.helpIt,
    help_co: t.helpCo,
    position: t.position,
    stat_key: t.statKey,
  };
  return (
    <CrudForm
      action={action}
      labels={labels}
      targets={Object.fromEntries(Object.keys(labels).map((name) => [name, `question_${name}`]))}
      errors={dict.errors}
      errorTitle={dict.common.errorSummary}
      submitLabel={question ? dict.common.save : t.addQuestion}
      pendingLabel={dict.common.sending}
      doneMessage={t.questionSaved}
      extraActions={extraActions}
      resetOnSuccess={!question}
    >
      {(field) => (
        <Fieldset legend={question ? t.editQuestion : t.addQuestion}>
          <LocalizedFields
            prefix="label"
            idPrefix="question_label"
            labels={{ fr: t.labelFr, it: t.labelIt, co: t.labelCo }}
            values={question?.label}
            optionalLabel={dict.common.optional}
            field={field}
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <SelectField
              name="type"
              id="question_type"
              label={t.questionType}
              options={questionTypes.map((value) => ({ value, label: dict.enums.questionType[value] }))}
              defaultValue={question?.type ?? "single_choice"}
              error={field("type")}
            />
            <TextField
              name="position"
              id="question_position"
              label={t.position}
              type="number"
              inputMode="numeric"
              min={0}
              max={1000}
              defaultValue={question?.position ?? nextPosition}
              error={field("position")}
            />
          </div>
          <LocalizedFields
            prefix="help"
            idPrefix="question_help"
            labels={{ fr: t.helpFr, it: t.helpIt, co: t.helpCo }}
            values={question?.help_text}
            frenchOptional
            optionalLabel={dict.common.optional}
            field={field}
          />
          <SelectField
            name="stat_key"
            id="question_stat_key"
            label={t.statKey}
            hint={t.statKeyHint}
            options={[
              { value: "", label: t.noStatKey },
              ...statKeys.map((value) => ({ value, label: dict.enums.statKey[value] })),
            ]}
            defaultValue={question?.stat_key ?? ""}
            optionalLabel={dict.common.optional}
            error={field("stat_key")}
          />
          <CheckboxField
            name="required"
            id="question_required"
            label={t.required}
            hint={t.requiredHint}
            defaultChecked={question?.required ?? false}
          />
        </Fieldset>
      )}
    </CrudForm>
  );
}
