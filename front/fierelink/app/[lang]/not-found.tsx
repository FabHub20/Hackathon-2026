import { ButtonLink } from "@/components/ui/button";
import { PageTitle } from "@/components/page-title";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";

export default async function NotFound() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <>
      <PageTitle intro={dict.common.notFoundText}>{dict.common.notFoundTitle}</PageTitle>
      <ButtonLink href={`/${locale}`}>{dict.common.backHome}</ButtonLink>
    </>
  );
}
