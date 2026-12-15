import type { Metadata } from "next";
import { Suspense } from "react";

import { InvitationPanel } from "@/components/auth/invitation-panel";
import { PageTitle } from "@/components/page-title";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { authHeaders } from "@/lib/session";

import { acceptInvitation, joinInvitation } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).invitation.title };
}

async function Panel() {
  const [headers, locale, dict] = await Promise.all([authHeaders(), getLocale(), getDictionary()]);
  return (
    <InvitationPanel
      loggedIn={headers !== undefined}
      accept={acceptInvitation.bind(null, locale)}
      join={joinInvitation.bind(null, locale)}
      loginHref={`/${locale}/login?next=${encodeURIComponent(`/${locale}/invitation`)}`}
      privacyHref={`/${locale}/privacy`}
      dict={{ invitation: dict.invitation, common: dict.common, errors: dict.errors, layout: dict.layout }}
    />
  );
}

export default async function InvitationPage() {
  const dict = await getDictionary();
  return (
    <>
      <PageTitle intro={dict.invitation.intro}>{dict.invitation.title}</PageTitle>
      <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
        <Panel />
      </Suspense>
    </>
  );
}
