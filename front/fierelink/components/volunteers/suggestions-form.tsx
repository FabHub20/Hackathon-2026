"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { CheckboxField, Fieldset } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export type SuggestionGroup = { legend: string; items: { key: string; label: string }[] };

/** Proposed shifts, all ticked: the organizer unticks what the fair does not need. */
export function SuggestionsForm({
  groups,
  action,
  t,
  common,
  errors,
}: {
  groups: SuggestionGroup[];
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  return (
    <CrudForm
      action={action}
      labels={{ key: t.suggestionsLegend, keys: t.suggestionsLegend }}
      targets={{ key: `suggestion-${groups[0]?.items[0]?.key ?? ""}` }}
      errors={errors}
      errorTitle={common.errorSummary}
      submitLabel={t.createSelected}
      pendingLabel={common.sending}
    >
      {() => (
        <div className="space-y-6">
          {groups.map((group) => (
            <Fieldset key={group.legend} legend={group.legend}>
              {group.items.map((item) => (
                <CheckboxField
                  key={item.key}
                  name="key"
                  id={`suggestion-${item.key}`}
                  value={item.key}
                  label={item.label}
                  defaultChecked
                />
              ))}
            </Fieldset>
          ))}
        </div>
      )}
    </CrudForm>
  );
}
