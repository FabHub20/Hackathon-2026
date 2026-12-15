import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { BookingForm } from "@/components/forms/booking-form";
import { PageTitle } from "@/components/page-title";
import { Notice } from "@/components/ui/notice";
import { getPublicFair } from "@/lib/api/public";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";

import { bookEntry } from "../actions";

type Props = PageProps<"/[lang]/fairs/[slug]/book">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).bookingForm.title };
}

async function Content({ params }: Props) {
  const { slug } = await params;
  const [fair, locale, dict] = await Promise.all([getPublicFair(slug), getLocale(), getDictionary()]);
  const name = localized(fair.name, locale);
  const t = dict.bookingForm;
  const entryFee = fair.status === "archived" ? null : fair.entry_fee;
  return (
    <>
      <BackLink href={`/${locale}/fairs/${slug}`}>{name}</BackLink>
      <PageTitle intro={fill(t.intro, { fair: name })}>{t.title}</PageTitle>
      {entryFee !== null ? (
        <BookingForm
          action={bookEntry.bind(null, slug, locale)}
          t={t}
          common={dict.common}
          errors={dict.errors}
          entryFee={Number(entryFee)}
          locale={locale}
          privacyHref={`/${locale}/privacy`}
          privacyLabel={dict.layout.privacy}
        />
      ) : (
        <Notice>{t.unavailable}</Notice>
      )}
    </>
  );
}

export default async function BookPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Content {...props} />
    </Suspense>
  );
}
