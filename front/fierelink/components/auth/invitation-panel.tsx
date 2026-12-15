"use client";

import { useEffect } from "react";

import { ActionButton } from "@/components/forms/action-button";
import { SectionTitle } from "@/components/page-title";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { useBrowserValue } from "@/lib/use-browser-value";

import { AcceptInvitationForm } from "./accept-invitation-form";

// Kept for this tab only, so the invitation survives a detour through the login page.
const STORAGE_KEY = "fierelink:invitation";

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

export function InvitationPanel({
  loggedIn,
  accept,
  join,
  loginHref,
  privacyHref,
  dict,
}: {
  loggedIn: boolean;
  accept: Action;
  join: Action;
  loginHref: string;
  privacyHref: string;
  dict: Pick<Dictionary, "invitation" | "common" | "errors" | "layout">;
}) {
  const t = dict.invitation;
  // Both are null while rendering on the server, undefined in the browser when absent.
  const fromLink = useBrowserValue(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? undefined,
  );
  const remembered = useBrowserValue(() => sessionStorage.getItem(STORAGE_KEY) ?? undefined);

  useEffect(() => {
    if (!fromLink) return;
    sessionStorage.setItem(STORAGE_KEY, fromLink);
    // The token leaves the address bar, out of the history and of shared screenshots.
    window.history.replaceState(null, "", window.location.pathname);
  }, [fromLink]);

  if (fromLink === null) return <p className="text-lg">{dict.common.loading}</p>;
  const token = fromLink ?? remembered;
  if (!token) return <Notice tone="error">{t.missing}</Notice>;

  if (loggedIn) {
    return (
      <ActionButton
        action={join}
        fields={{ token }}
        label={t.join}
        pendingLabel={dict.common.sending}
        errors={dict.errors}
        errorTitle={dict.common.errorSummary}
      />
    );
  }
  return (
    <>
      <AcceptInvitationForm
        action={accept}
        token={token}
        t={t}
        common={dict.common}
        errors={dict.errors}
        privacyHref={privacyHref}
        privacyLabel={dict.layout.privacy}
      />
      <section aria-labelledby="existing-title" className="mt-12 border-t-2 border-secondary pt-6">
        <SectionTitle id="existing-title">{t.existingTitle}</SectionTitle>
        <p className="mb-4 text-lg">{t.existingText}</p>
        <ButtonLink href={loginHref} variant="secondary">
          {t.login}
        </ButtonLink>
      </section>
    </>
  );
}
