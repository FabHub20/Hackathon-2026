import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { PrintButton } from "@/components/print-button";
import { SelectField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { apiLocales, localeNames, toApiLocale } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/surveys/[surveyId]/qr">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).surveysAdmin.qrCode };
}

async function SurveyQrCode({ params, searchParams }: Props) {
  const [{ id, surveyId }, query, locale, dict] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getDictionary(),
  ]);
  const t = dict.surveysAdmin;
  const { headers } = await requireUser(locale);
  // Visitors answer in the language of the printed code, whatever the organizer reads.
  const language =
    typeof query.language === "string" ? toApiLocale(query.language) : toApiLocale(locale);
  const link = (channel: "qr_code" | "volunteer_tablet") =>
    api.GET("/api/v1/surveys/{survey_id}/public-link", {
      headers,
      params: { path: { survey_id: surveyId }, query: { locale: language, channel } },
    });
  const [surveyResponse, qrResponse, tabletResponse] = await Promise.all([
    api.GET("/api/v1/surveys/{item_id}", { headers, params: { path: { item_id: surveyId } } }),
    link("qr_code"),
    link("volunteer_tablet"),
  ]);
  const survey = expectData(surveyResponse, locale);
  const qr = expectData(qrResponse, locale);
  const tablet = expectData(tabletResponse, locale);
  const title = localized(survey.title, language);

  return (
    <>
      <div className="print:hidden">
        <BackLink href={`/${locale}/dashboard/fairs/${id}/surveys/${surveyId}`}>{fill(t.manage, { title })}</BackLink>
      </div>
      <PageTitle level={2} intro={t.qrIntro}>{fill(t.qrTitle, { title })}</PageTitle>
      {survey.status !== "open" && (
        <div className="mb-6 print:hidden">
          <Notice tone="info">{t.notOpenWarning}</Notice>
        </div>
      )}
      <form method="get" className="mb-8 flex flex-wrap items-end gap-4 print:hidden">
        <div className="min-w-64">
          <SelectField
            name="language"
            label={t.qrLanguage}
            options={apiLocales.map((value) => ({ value, label: localeNames[value] }))}
            defaultValue={language}
          />
        </div>
        <button type="submit" className={buttonClass("secondary")}>
          {t.qrShow}
        </button>
        <PrintButton label={t.print} />
      </form>

      <figure lang={language} role="figure" aria-label={title} className="mx-auto max-w-md text-center">
        {/* A data URI from the API: next/image would add nothing to an inline SVG. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr.qr_code_svg} alt={t.qrAlt} className="mx-auto w-full max-w-sm" />
        <figcaption className="mt-4 text-2xl font-bold text-text-dark">{title}</figcaption>
      </figure>
      <p className="mt-6 text-center text-lg">
        {t.qrUrl}
        <br />
        <span className="break-all font-semibold">{qr.url}</span>
      </p>

      <section aria-labelledby="tablet-title" className="mt-10 rounded-xl border-2 border-secondary p-5 print:hidden">
        <h2 id="tablet-title" className="text-xl font-bold text-text-dark">
          {t.tabletTitle}
        </h2>
        <p className="mt-2 text-lg">{t.tabletIntro}</p>
        <p className="mt-2 text-lg">
          <a href={tablet.url} className="break-all text-primary underline" target="_blank" rel="noreferrer">
            {tablet.url}
            <span className="sr-only"> {dict.common.newTab}</span>
          </a>
        </p>
      </section>
    </>
  );
}

export default async function SurveyQrPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <SurveyQrCode {...props} />
    </Suspense>
  );
}
