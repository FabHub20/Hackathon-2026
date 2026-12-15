import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection, EmptyState } from "@/components/dashboard/shell";
import { Notice } from "@/components/ui/notice";
import { type SuggestionGroup, SuggestionsForm } from "@/components/volunteers/suggestions-form";
import { timeRange } from "@/components/volunteers/shift-summary";
import { api } from "@/lib/api/client";
import { fairDay } from "@/lib/fair-time";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatDate, formatNumber, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { applySuggestions } from "../actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/shifts/suggestions">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.suggestionsTitle };
}

async function Suggestions({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const proposal = expectData(
    await api.GET("/api/v1/fairs/{fair_id}/shift-suggestions", {
      headers,
      params: { path: { fair_id: id } },
    }),
    locale,
  );

  const groups = new Map<string, SuggestionGroup>();
  for (const suggestion of proposal.suggestions) {
    const day = fairDay(suggestion.starts_at);
    const group = groups.get(day) ?? { legend: formatDate(day, locale), items: [] };
    group.items.push({
      key: suggestion.key,
      label: fill(t.suggestionLabel, {
        // Set-up and teardown are named after their kind already.
        title:
          suggestion.kind === "zone" || suggestion.kind === "event"
            ? `${dict.enums.shiftSuggestionKind[suggestion.kind]} : ${localized(suggestion.title, locale)}`
            : localized(suggestion.title, locale),
        when: timeRange(suggestion, locale, t),
        count: suggestion.required_count,
      }),
    });
    groups.set(day, group);
  }
  const visitors = { count: formatNumber(proposal.daily_visitors, locale) };

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/shifts`}>{t.backToShifts}</BackLink>
      <DashboardSection id="suggestions" title={t.suggestionsTitle} intro={t.suggestionsIntro}>
        <div className="mb-6">
          {proposal.attendance_assumed ? (
            <Notice>{fill(t.suggestionsAssumed, visitors)}</Notice>
          ) : (
            <p className="text-lg">{fill(t.suggestionsAttendance, visitors)}</p>
          )}
        </div>
        {groups.size === 0 ? (
          <EmptyState message={t.noSuggestions} />
        ) : (
          <SuggestionsForm
            groups={[...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, group]) => group)}
            action={applySuggestions.bind(null, id, locale)}
            t={t}
            common={dict.common}
            errors={dict.errors}
          />
        )}
      </DashboardSection>
    </>
  );
}

export default async function SuggestionsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Suggestions {...props} />
    </Suspense>
  );
}
