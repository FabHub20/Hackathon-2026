"use client";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { type Option, SelectField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";

/** Role of one member, changed by an organizer: the button names the person for screen readers. */
export function RoleForm({
  id,
  name,
  role,
  roles,
  action,
  t,
  common,
  errors,
}: {
  /** Membership id, keeps the field id unique in the table. */
  id: string;
  name: string;
  role: string;
  roles: Option[];
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary } = errorsOf(state, errors, { role: t.memberRole });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      {state.status === "success" && <Notice tone="success">{t.roleSaved}</Notice>}
      <SelectField
        name="role"
        id={`role-${id}`}
        label={fill(t.saveRole, { name })}
        options={roles}
        defaultValue={role}
      />
      <SubmitButton pending={pending} pendingLabel={common.sending} variant="secondary">
        {common.save}
      </SubmitButton>
    </form>
  );
}
