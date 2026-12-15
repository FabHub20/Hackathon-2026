"use client";

import { useState } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import { DetailCard, EmptyState } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Button } from "@/components/ui/button";
import { Fieldset, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

/** The skills an organization looks for (bar, kitchen, parking...), named in each language. */
export function SkillsCatalog({
  skills,
  locale,
  onCreate,
  onUpdate,
  onDelete,
  t,
  common,
  errors,
}: {
  skills: Schemas["SkillRead"][];
  locale: Locale;
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (skillId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (skillId: string) => Promise<ActionState>;
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const [editing, setEditing] = useState<Schemas["SkillRead"] | null>(null);
  const labels = {
    code: t.skillCode,
    label_fr: t.skillLabelFr,
    label_it: t.skillLabelIt,
    label_co: t.skillLabelCo,
    label: t.skillLabelFr,
  };

  return (
    <div className="space-y-8">
      {skills.length === 0 ? (
        <EmptyState message={t.noSkills} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {skills.map((skill) => {
            const name = localized(skill.label, locale);
            return (
              <li key={skill.id}>
                <DetailCard
                  title={name}
                  actions={
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`${t.edit} : ${name}`}
                        onClick={() => setEditing(skill)}
                      >
                        {t.edit}
                      </Button>
                      <ActionButton
                        action={onDelete.bind(null, skill.id)}
                        label={`${t.delete} : ${name}`}
                        pendingLabel={common.sending}
                        doneMessage={t.skillDeleted}
                        errors={errors}
                        errorTitle={common.errorSummary}
                        variant="secondary"
                      />
                    </>
                  }
                >
                  <p className="text-base text-text-body">{skill.code}</p>
                </DetailCard>
              </li>
            );
          })}
        </ul>
      )}

      <CrudForm
        key={editing?.id ?? "new-skill"}
        action={editing ? onUpdate.bind(null, editing.id) : onCreate}
        labels={labels}
        errors={errors}
        errorTitle={common.errorSummary}
        submitLabel={editing ? common.save : t.addSkill}
        pendingLabel={common.sending}
        doneMessage={t.skillSaved}
        extraActions={
          editing && (
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
              {t.cancel}
            </Button>
          )
        }
      >
        {(field) => (
          <Fieldset legend={editing ? t.editSkill : t.addSkill}>
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="label_fr"
                id="skill-label-fr"
                lang="fr"
                label={t.skillLabelFr}
                defaultValue={editing?.label.fr ?? ""}
                error={field("label_fr") ?? field("label")}
              />
              <TextField
                name="code"
                id="skill-code"
                label={t.skillCode}
                hint={t.skillCodeHint}
                autoComplete="off"
                defaultValue={editing?.code ?? ""}
                error={field("code")}
              />
              <TextField
                name="label_it"
                id="skill-label-it"
                lang="it"
                label={t.skillLabelIt}
                optionalLabel={common.optional}
                defaultValue={editing?.label.it ?? ""}
                error={field("label_it")}
              />
              <TextField
                name="label_co"
                id="skill-label-co"
                lang="co"
                label={t.skillLabelCo}
                optionalLabel={common.optional}
                defaultValue={editing?.label.co ?? ""}
                error={field("label_co")}
              />
            </div>
          </Fieldset>
        )}
      </CrudForm>
    </div>
  );
}
