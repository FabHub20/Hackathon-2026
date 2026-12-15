"use client";

import { useState } from "react";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { Button, buttonClass } from "@/components/ui/button";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Fieldset, type Option, SelectField, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import { type Locale, apiLocales, localeNames, toApiLocale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";

/** The link of a new invitation, shown once, to copy or send by text message. */
function InvitationLink({
  link,
  phone,
  organizationName,
  t,
}: {
  link: string;
  phone?: string;
  organizationName: string;
  t: Dictionary["volunteers"];
}) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const sms = `sms:${phone ?? ""}?body=${encodeURIComponent(
    fill(t.smsBody, { organization: organizationName, link }),
  )}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <section aria-labelledby="invitation-link-title" className="space-y-4 rounded-xl border-2 border-primary p-5">
      <h3 id="invitation-link-title" className="text-xl font-bold text-text-dark">
        {t.inviteLinkTitle}
      </h3>
      <p className="text-lg">{t.inviteLinkIntro}</p>
      <TextField name="invitation_link" label={t.inviteLinkLabel} value={link} readOnly />
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={copy}>
          {t.copyLink}
        </Button>
        <a
          href={sms}
          className={buttonClass("secondary")}
        >
          {t.sendSms}
        </a>
      </div>
      <div aria-live="polite">
        {copied === "done" && <p className="text-lg font-semibold text-success">{t.linkCopied}</p>}
        {copied === "failed" && <p className="text-lg font-semibold text-danger">{t.copyFailed}</p>}
      </div>
    </section>
  );
}

/** Invite someone by e-mail or phone; with a phone, the link is shown to send by SMS. */
export function InviteForm({
  action,
  locale,
  organizationName,
  roles,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  organizationName: string;
  /** Volunteer first: it is the usual invitation and the safest default. */
  roles: Option[];
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const [phone, setPhone] = useState("");
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary, field } = errorsOf(state, errors, {
    email: t.inviteEmail,
    phone: t.invitePhone,
  });
  const link = state.status === "success" ? state.message : undefined;

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
        {state.status === "success" && <Notice tone="success">{t.inviteDone}</Notice>}
        <Fieldset legend={t.inviteTitle}>
          <p className="text-lg">{t.inviteIntro}</p>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              name="email"
              id="invite-email"
              type="email"
              autoComplete="off"
              label={t.inviteEmail}
              optionalLabel={common.optional}
              error={field("email")}
            />
            <TextField
              name="phone"
              id="invite-phone"
              type="tel"
              autoComplete="off"
              label={t.invitePhone}
              hint={t.invitePhoneHint}
              optionalLabel={common.optional}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              error={field("phone")}
            />
          </div>
          <SelectField
            name="role"
            id="invite-role"
            label={t.inviteRole}
            hint={t.roleHint}
            defaultValue={roles[0]?.value}
            options={roles}
          />
          <SelectField
            name="locale"
            id="invite-locale"
            label={t.inviteLanguage}
            defaultValue={toApiLocale(locale)}
            options={apiLocales.map((value) => ({ value, label: localeNames[value] }))}
          />
        </Fieldset>
        <SubmitButton pending={pending} pendingLabel={common.sending}>
          {t.inviteSubmit}
        </SubmitButton>
      </form>
      {link && (
        <InvitationLink
          link={link}
          phone={phone.trim() || undefined}
          organizationName={organizationName}
          t={t}
        />
      )}
    </div>
  );
}
