import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { PrintButton } from "@/components/print-button";
import { DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { AnswerBars } from "@/components/dashboard/surveys/answer-bars";
import { api } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { type Dictionary, getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatNumber, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/surveys/[surveyId]/results">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).surveysAdmin.results };
}

/** Detail of one question, once it has enough answers to keep visitors anonymous. */
function QuestionDetail({
  question,
  min,
  locale,
  t,
}: {
  question: Schemas["QuestionResult"];
  min: number;
  locale: Locale;
  t: Dictionary["surveysAdmin"];
}) {
  if (question.suppressed) return <p className="text-lg">{fill(t.suppressed, { min })}</p>;
  const average = question.average && (
    <p className="text-lg font-semibold">
      {fill(question.type === "scale_1_5" ? t.average : t.averageNumber, {
        value: formatNumber(question.average, locale),
      })}
    </p>
  );
  if (question.type === "short_text") {
    return (
      <>
        <h4 className="text-lg font-bold text-text-dark">{t.textAnswers}</h4>
        <ul className="list-disc space-y-2 pl-8 text-lg">
          {question.texts.map((text, index) => (
            // Texts are sorted and may repeat: the index keeps keys unique.
            <li key={`${index}-${text}`}>{text}</li>
          ))}
        </ul>
      </>
    );
  }
  return (
    <>
      {average}
      {question.options.length > 0 && (
        <AnswerBars
          rows={question.options.map((option) => ({
            key: option.code,
            label: option.label ? localized(option.label, locale) : fill(t.scaleValue, { value: option.code }),
            count: option.count,
          }))}
          total={question.answer_count}
          shareTemplate={t.share}
        />
      )}
    </>
  );
}

async function SurveyResults({ params }: Props) {
  const [{ id, surveyId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.surveysAdmin;
  const { headers } = await requireUser(locale);
  const [surveyResponse, resultsResponse] = await Promise.all([
    api.GET("/api/v1/surveys/{item_id}", { headers, params: { path: { item_id: surveyId } } }),
    api.GET("/api/v1/surveys/{survey_id}/results", { headers, params: { path: { survey_id: surveyId } } }),
  ]);
  const survey = expectData(surveyResponse, locale);
  const results = expectData(resultsResponse, locale);
  const title = localized(survey.title, locale);
  const min = results.min_answers;

  return (
    <>
      <div className="print:hidden">
        <BackLink href={`/${locale}/dashboard/fairs/${id}/surveys/${surveyId}`}>{fill(t.manage, { title })}</BackLink>
      </div>
      <PageTitle level={2} intro={fill(t.minRule, { min })}>{fill(t.resultsTitle, { title })}</PageTitle>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <StatusBadge tone="primary">{fill(t.responses, { count: results.response_count })}</StatusBadge>
        <PrintButton label={t.print} />
      </div>
      {results.questions.length === 0 ? (
        <EmptyState message={t.noQuestions} />
      ) : (
        <ol className="space-y-4">
          {results.questions.map((question, index) => (
            <li key={question.question_id} className="break-inside-avoid">
              <DetailCard
                title={`${index + 1}. ${localized(question.label, locale)}`}
                badge={<StatusBadge>{fill(t.answers, { count: question.answer_count })}</StatusBadge>}
              >
                <div className="space-y-4">
                  <QuestionDetail question={question} min={min} locale={locale} t={t} />
                </div>
              </DetailCard>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export default async function SurveyResultsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <SurveyResults {...props} />
    </Suspense>
  );
}
