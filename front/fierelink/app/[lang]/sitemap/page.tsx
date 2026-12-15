import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageTitle, SectionTitle } from "@/components/page-title";
import { getPublicFairs } from "@/lib/api/public";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).sitemap.title };
}

const linkClass = "font-bold text-primary underline hover:text-primary-deep";

/** Second way to reach every public page besides the menus (RGAA criterion 12.1). */
export default async function SitemapPage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="p-10 text-lg">{dict.common.loading}</p>}>
      <SitemapContent />
    </Suspense>
  );
}

async function SitemapContent() {
  const [locale, dict, fairs] = await Promise.all([getLocale(), getDictionary(), getPublicFairs()]);
  const { sitemap } = dict;
  return (
    <>
      <PageTitle intro={sitemap.intro}>{sitemap.title}</PageTitle>
      <div className="space-y-8 text-lg">
        <section aria-labelledby="sitemap-public">
          <SectionTitle id="sitemap-public">{sitemap.publicTitle}</SectionTitle>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <Link href={`/${locale}`} className={linkClass}>
                {dict.layout.home}
              </Link>
              {fairs.length > 0 && (
                <ul className="mt-2 list-[circle] space-y-2 pl-6">
                  {fairs.map((fair) => (
                    <li key={fair.slug}>
                      <Link href={`/${locale}/fairs/${fair.slug}`} className={linkClass}>
                        {localized(fair.name, locale)}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          </ul>
        </section>
        <section aria-labelledby="sitemap-account">
          <SectionTitle id="sitemap-account">{sitemap.accountTitle}</SectionTitle>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <Link href={`/${locale}/login`} className={linkClass}>
                {sitemap.login}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/dashboard`} prefetch={false} className={linkClass}>
                {dict.layout.organizerSpace}
              </Link>
            </li>
          </ul>
        </section>
        <section aria-labelledby="sitemap-info">
          <SectionTitle id="sitemap-info">{sitemap.infoTitle}</SectionTitle>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <Link href={`/${locale}/accessibility`} className={linkClass}>
                {dict.accessibility.title}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/privacy`} className={linkClass}>
                {dict.layout.privacy}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/sitemap`} aria-current="page" className={linkClass}>
                {sitemap.title}
              </Link>
            </li>
          </ul>
        </section>
      </div>
    </>
  );
}
