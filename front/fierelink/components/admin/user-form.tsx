"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { CheckboxField, type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

export type UserLabels = {
  fullName: string;
  email: string;
  phone: string;
  locale: string;
  password: string;
  passwordHint: string;
  admin: string;
  adminHint: string;
  optional: string;
};

/** An account: created with a first password, then edited without touching it. */
export function UserForm({
  action,
  user,
  locales,
  labels,
  errors,
  errorTitle,
  submitLabel,
  pendingLabel,
  doneMessage,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  user?: Schemas["UserRead"];
  locales: Option[];
  labels: UserLabels;
  errors: ErrorMessages;
  errorTitle: string;
  submitLabel: string;
  pendingLabel: string;
  doneMessage?: string;
}) {
  return (
    <CrudForm
      action={action}
      labels={{
        full_name: labels.fullName,
        email: labels.email,
        password: labels.password,
        is_platform_admin: labels.admin,
      }}
      errors={errors}
      errorTitle={errorTitle}
      submitLabel={submitLabel}
      pendingLabel={pendingLabel}
      doneMessage={doneMessage}
    >
      {(field) => (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              name="full_name"
              label={labels.fullName}
              autoComplete="off"
              defaultValue={user?.full_name}
              error={field("full_name")}
            />
            <TextField
              name="email"
              type="email"
              label={labels.email}
              autoComplete="off"
              defaultValue={user?.email}
              error={field("email")}
            />
            <TextField
              name="phone"
              type="tel"
              label={labels.phone}
              autoComplete="off"
              defaultValue={user?.phone ?? ""}
              optionalLabel={labels.optional}
              error={field("phone")}
            />
            <SelectField
              name="locale"
              label={labels.locale}
              options={locales}
              defaultValue={user?.locale ?? "fr"}
              error={field("locale")}
            />
            {!user && (
              <TextField
                name="password"
                type="password"
                label={labels.password}
                hint={labels.passwordHint}
                autoComplete="new-password"
                error={field("password")}
              />
            )}
          </div>
          <CheckboxField
            name="is_platform_admin"
            label={labels.admin}
            hint={labels.adminHint}
            defaultChecked={user?.is_platform_admin ?? false}
            error={field("is_platform_admin")}
          />
        </>
      )}
    </CrudForm>
  );
}
