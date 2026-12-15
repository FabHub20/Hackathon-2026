import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { RegistrationForm } from "@/components/forms/registration-form";
import { PageTitle } from "@/components/page-title";
import { Notice } from "@/components/ui/notice";
import { getPublicFair } from "@/lib/api/public";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";

import { registerExhibitor } from "../actions";

type Props = PageProps<"/[lang]/fairs/[slug]/register">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).registrationForm.title };
}

async function Content({ params }: Props) {
  const { slug } = await params;
  const [fair, locale, dict] = await Promise.all([getPublicFair(slug), getLocale(), getDictionary()]);
  const name = localized(fair.name, locale);
  const t = dict.registrationForm;
  return (
    <>
      <BackLink href={`/${locale}/fairs/${slug}`}>{name}</BackLink>
      <PageTitle intro={fill(t.intro, { fair: name })}>{t.title}</PageTitle>
      {fair.registrations_open ? (
        <RegistrationForm
          action={registerExhibitor.bind(null, slug, locale)}
          texts={{
            form: t,
            optional: dict.common.optional,
            activity: dict.enums.activity,
            legalIdType: dict.enums.legalIdType,
          }}
          common={dict.common}
          errors={dict.errors}
          privacyHref={`/${locale}/privacy`}
          privacyLabel={dict.layout.privacy}
        />
      ) : (
        <Notice>{dict.errors.registrations_closed}</Notice>
      )}
    </>
  );
}

export default async function RegisterPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Content {...props} />
    </Suspense>
  );
}
