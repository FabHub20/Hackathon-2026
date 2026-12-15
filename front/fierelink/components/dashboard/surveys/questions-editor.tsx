"use client";

import { EditableList, ItemActions } from "@/components/dashboard/editable-list";
import { MissingTranslations } from "@/components/dashboard/localized-fields";
import { DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

import { QuestionForm } from "./question-form";
import { QuestionOptions } from "./question-options";

export type SurveyDict = Pick<Dictionary, "surveysAdmin" | "common" | "enums" | "dashboard"> & {
  errors: ErrorMessages;
};
export type QuestionWithOptions = Schemas["SurveyQuestionRead"] & {
  options: Schemas["SurveyQuestionOptionRead"][];
};

/** Questions of a survey or of a template, in display order, with their proposed answers. */
export function QuestionsEditor({
  questions,
  onSave,
  onDelete,
  onAddOption,
  onDeleteOption,
  locale,
  dict,
}: {
  questions: QuestionWithOptions[];
  onSave: (questionId: string | null, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (questionId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onAddOption: (questionId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDeleteOption: (optionId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  dict: SurveyDict;
}) {
  const t = dict.surveysAdmin;
  const nextPosition = Math.max(0, ...questions.map((question) => question.position + 1));
  return (
    <EditableList<QuestionWithOptions>
      cancelLabel={dict.dashboard.cancel}
      renderList={(edit) =>
        questions.length === 0 ? (
          <EmptyState message={t.noQuestions} />
        ) : (
          <ol className="space-y-4">
            {questions.map((question, index) => {
              const label = localized(question.label, locale);
              const hasOptions = question.type === "single_choice" || question.type === "multiple_choice";
              return (
                <li key={question.id}>
                  <DetailCard
                    // The rank, not the stored position, which may start at 0 or leave gaps.
                    title={`${index + 1}. ${label}`}
                    badge={
                      <>
                        <StatusBadge>{dict.enums.questionType[question.type]}</StatusBadge>
                        {question.stat_key && (
                          <StatusBadge tone="primary">{dict.enums.statKey[question.stat_key]}</StatusBadge>
                        )}
                        {question.required && <StatusBadge tone="warning">{t.required}</StatusBadge>}
                      </>
                    }
                    actions={
                      <ItemActions
                        name={label}
                        onEdit={() => edit(question)}
                        deleteAction={onDelete.bind(null, question.id)}
                        labels={{
                          edit: dict.dashboard.edit,
                          delete: dict.dashboard.delete,
                          deleted: t.questionDeleted,
                          sending: dict.common.sending,
                          errorSummary: dict.common.errorSummary,
                        }}
                        errors={dict.errors}
                      />
                    }
                  >
                    <div className="space-y-4 text-lg">
                      {question.help_text && <p>{localized(question.help_text, locale)}</p>}
                      <MissingTranslations value={question.label} template={dict.common.translationsMissing} />
                      {hasOptions && (
                        <QuestionOptions
                          question={question}
                          options={question.options}
                          onAdd={onAddOption}
                          onDelete={onDeleteOption}
                          locale={locale}
                          dict={dict}
                        />
                      )}
                    </div>
                  </DetailCard>
                </li>
              );
            })}
          </ol>
        )
      }
      renderForm={(editing, cancel, formKey) => (
        <QuestionForm
          key={formKey}
          action={onSave.bind(null, editing?.id ?? null)}
          question={editing}
          nextPosition={nextPosition}
          extraActions={cancel}
          dict={dict}
        />
      )}
    />
  );
}
