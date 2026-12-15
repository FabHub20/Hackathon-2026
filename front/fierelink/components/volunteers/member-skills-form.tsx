"use client";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

const levels = [0, 1, 2, 3] as const;

/** One question per skill, answered with large radio buttons: no, beginner, at ease, experienced. */
export function MemberSkillsForm({
  id,
  skills,
  current,
  action,
  locale,
  doneMessage,
  t,
  common,
  errors,
}: {
  /** Prefix of the field ids, unique on the page. */
  id: string;
  skills: Schemas["SkillRead"][];
  current: Schemas["MemberSkillRead"][];
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  doneMessage: string;
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary } = errorsOf(state, errors, { skills: t.skillsLegend });
  const levelOf = new Map(current.map((skill) => [skill.skill_id, skill.level]));
  const levelLabels = [t.levelNone, t.level1, t.level2, t.level3];

  if (skills.length === 0) return <p className="text-lg">{t.noSkills}</p>;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      {state.status === "success" && <Notice tone="success">{doneMessage}</Notice>}
      <p className="text-lg">{t.skillsHint}</p>
      <div className="space-y-4">
        {skills.map((skill) => {
          const saved = levelOf.get(skill.id) ?? 0;
          return (
            <fieldset key={skill.id} className="rounded-xl border-2 border-secondary p-4">
              <legend className="px-2 text-xl font-bold text-text-dark">
                {localized(skill.label, locale)}
              </legend>
              <div className="flex flex-wrap gap-3">
                {levels.map((level) => {
                  const inputId = `${id}-${skill.id}-${level}`;
                  return (
                    <div key={level} className="flex items-center">
                      <input
                        type="radio"
                        id={inputId}
                        name={`level_${skill.id}`}
                        value={level}
                        defaultChecked={saved === level}
                        className="peer sr-only"
                      />
                      <label
                        htmlFor={inputId}
                        className="inline-flex min-h-12 cursor-pointer items-center rounded-lg border-2 border-primary bg-bg-main px-4 py-2 text-lg font-semibold text-primary peer-checked:bg-primary peer-checked:text-text-light peer-focus-visible:outline-4 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-text-dark"
                      >
                        {levelLabels[level]}
                      </label>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
      <SubmitButton pending={pending} pendingLabel={common.sending}>
        {common.save}
      </SubmitButton>
    </form>
  );
}
