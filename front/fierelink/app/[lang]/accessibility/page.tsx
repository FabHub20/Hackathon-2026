import type { Metadata } from "next";

import { PageTitle, SectionTitle } from "@/components/page-title";
import { ACCESSIBILITY_AUDIT } from "@/lib/accessibility";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatDate } from "@/lib/i18n/format";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).accessibility.title };
}

/** Accessibility statement required next to the footer mention (RGAA, French law 2005-102 art. 47). */
export default async function AccessibilityPage() {
  const [locale, { accessibility: t }] = await Promise.all([getLocale(), getDictionary()]);
  const audit = ACCESSIBILITY_AUDIT;
  const date = formatDate(audit.date, locale);
  const sections = [
    ["a11y-state", t.stateTitle, [fill(t.state, { status: t[`status_${audit.status}`] })]],
    [
      "a11y-results",
      t.resultsTitle,
      [
        fill(t.results, { date, rate: audit.rate, met: audit.criteriaMet, applicable: audit.criteriaApplicable }),
        fill(t.method, { pages: audit.pagesTested }),
      ],
    ],
  ] as const;
  const issues = [t.issue_lang, t.issue_dashboard, t.issue_srtest];
  const after = [
    ["a11y-setup", t.setupTitle, fill(t.setup, { date })],
    ["a11y-pages", t.pagesTitle, t.pages],
    ["a11y-contact", t.contactTitle, t.contact],
    ["a11y-remedy", t.remedyTitle, t.remedy],
  ] as const;

  return (
    <>
      <PageTitle intro={t.intro}>{t.title}</PageTitle>
      <div className="max-w-[78ch] space-y-8 text-lg leading-relaxed text-text-body">
        <p>{t.scope}</p>
        {sections.map(([id, title, paragraphs]) => (
          <section key={id} aria-labelledby={id}>
            <SectionTitle id={id}>{title}</SectionTitle>
            {paragraphs.map((text) => (
              <p key={text} className="mt-2">
                {text}
              </p>
            ))}
          </section>
        ))}
        <section aria-labelledby="a11y-issues">
          <SectionTitle id="a11y-issues">{t.issuesTitle}</SectionTitle>
          <ul className="mt-2 list-disc space-y-2 pl-6">
            {issues.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </section>
        {after.map(([id, title, text]) => (
          <section key={id} aria-labelledby={id}>
            <SectionTitle id={id}>{title}</SectionTitle>
            <p className="mt-2">{text}</p>
          </section>
        ))}
      </div>
    </>
  );
}
