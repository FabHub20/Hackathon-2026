"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import { LocalizedFields } from "@/components/dashboard/localized-fields";
import { ActionButton } from "@/components/forms/action-button";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { fill, localized } from "@/lib/i18n/format";

import type { SurveyDict } from "./questions-editor";

/** Proposed answers of a choice question: listed in order, removable, added one at a time. */
export function QuestionOptions({
  question,
  options,
  onAdd,
  onDelete,
  locale,
  dict,
}: {
  question: Schemas["SurveyQuestionRead"];
  options: Schemas["SurveyQuestionOptionRead"][];
  onAdd: (questionId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (optionId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  dict: SurveyDict;
}) {
  const t = dict.surveysAdmin;
  const idPrefix = `option_${question.id}_label`;
  // Every question has these controls: its wording tells them apart for screen readers.
  const questionLabel = localized(question.label, locale);
  const headingId = `options-${question.id}`;
  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <h4 id={headingId} className="text-lg font-bold text-text-dark">
        {`${t.optionsTitle} · ${questionLabel}`}
      </h4>
      {options.length === 0 ? (
        <p className="text-base">{t.noOptions}</p>
      ) : (
        <ol className="list-decimal space-y-3 pl-8">
          {options.map((option) => {
            const label = localized(option.label, locale);
            return (
              <li key={option.id}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-lg">{label}</span>
                  <ActionButton
                    action={onDelete.bind(null, option.id)}
                    label={fill(t.deleteOption, { label })}
                    pendingLabel={dict.common.sending}
                    doneMessage={t.optionDeleted}
                    errors={dict.errors}
                    errorTitle={dict.common.errorSummary}
                    variant="secondary"
                    removesItself
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <CrudForm
        action={onAdd.bind(null, question.id)}
        labels={{ label_fr: t.optionLabelFr, label_it: t.optionLabelIt, label_co: t.optionLabelCo }}
        targets={{ label_fr: `${idPrefix}_fr`, label_it: `${idPrefix}_it`, label_co: `${idPrefix}_co` }}
        errors={dict.errors}
        errorTitle={dict.common.errorSummary}
        submitLabel={`${t.addOption} · ${questionLabel}`}
        pendingLabel={dict.common.sending}
        doneMessage={t.optionSaved}
        resetOnSuccess
      >
        {(field) => (
          <LocalizedFields
            prefix="label"
            idPrefix={idPrefix}
            labels={{ fr: t.optionLabelFr, it: t.optionLabelIt, co: t.optionLabelCo }}
            optionalLabel={dict.common.optional}
            field={field}
          />
        )}
      </CrudForm>
    </section>
  );
}
