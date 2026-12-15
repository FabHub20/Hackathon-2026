import { ResendForm } from "@/components/access/resend-form";
import { PageTitle, SectionTitle } from "@/components/page-title";
import { Notice } from "@/components/ui/notice";
import type { AccessKind } from "@/lib/access-links";
import { getPublicFairs } from "@/lib/api/public";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

import { resendLink } from "./actions";

/** Shown without a link, or with one that expired: lets the person ask for a new one. */
export async function NoLink({
  kind,
  locale,
  dict,
  expired = false,
}: {
  kind: AccessKind;
  locale: Locale;
  dict: Dictionary;
  expired?: boolean;
}) {
  const fairs = await getPublicFairs();
  const t = dict.access;
  return (
    <>
      <PageTitle intro={t.noLinkText}>{t.noLinkTitle}</PageTitle>
      {expired && <Notice tone="error">{dict.errors.link_invalid_or_expired}</Notice>}
      <section aria-labelledby="resend-title" className="mt-8">
        <SectionTitle id="resend-title">{t.resendTitle}</SectionTitle>
        <ResendForm
          action={resendLink.bind(null, locale)}
          kind={kind}
          fairs={fairs.map((fair) => ({ value: fair.slug, label: localized(fair.name, locale) }))}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </section>
    </>
  );
}
