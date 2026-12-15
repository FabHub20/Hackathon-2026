import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection, EmptyState } from "@/components/dashboard/shell";
import { PageTitle } from "@/components/page-title";
import { AvailabilityForm } from "@/components/volunteers/availability-form";
import { MemberSkillsForm } from "@/components/volunteers/member-skills-form";
import { api } from "@/lib/api/client";
import { fairDay, requestTime } from "@/lib/fair-time";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { saveAvailabilities, saveMemberSkills } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.profileTitle };
}

async function Profile() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { user, headers } = await requireUser(locale);
  // One request returns what a volunteer may see: their organizations' skills and upcoming fairs.
  const organizations = expectData(await api.GET("/api/v1/me/volunteering", { headers }), locale);
  const today = fairDay(requestTime().toISOString());

  return (
    <>
      <BackLink href={`/${locale}/dashboard`}>{dict.dashboard.backToDashboard}</BackLink>
      <PageTitle intro={t.profileIntro}>{t.profileTitle}</PageTitle>
      {organizations.length === 0 && <EmptyState message={dict.dashboard.noOrganization} />}
      {organizations.map((organization) => (
        <div key={organization.organization_id}>
          <DashboardSection
            id={`skills-${organization.organization_id}`}
            title={fill(t.skillsTitle, { organization: organization.organization_name })}
          >
            <MemberSkillsForm
              id={`skills-${organization.organization_id}`}
              skills={organization.skills}
              current={organization.my_skills}
              action={saveMemberSkills.bind(null, organization.organization_id, user.id)}
              locale={locale}
              doneMessage={t.skillsSaved}
              t={t}
              common={dict.common}
              errors={dict.errors}
            />
          </DashboardSection>
          {organization.fairs.length === 0 ? (
            <DashboardSection
              id={`fairs-${organization.organization_id}`}
              title={organization.organization_name}
            >
              <EmptyState message={t.noUpcomingFairs} />
            </DashboardSection>
          ) : (
            organization.fairs.map((fair) => (
              <DashboardSection
                key={fair.fair_id}
                id={`availability-${fair.fair_id}`}
                title={fill(t.availabilityTitle, { fair: localized(fair.name, locale) })}
              >
                <AvailabilityForm
                  id={`availability-${fair.fair_id}`}
                  fair={fair}
                  today={today}
                  slots={fair.slots}
                  action={saveAvailabilities.bind(null, fair.fair_id, user.id)}
                  locale={locale}
                  doneMessage={t.availabilitySaved}
                  t={t}
                  common={dict.common}
                  errors={dict.errors}
                />
              </DashboardSection>
            ))
          )}
        </div>
      ))}
    </>
  );
}

export default async function ProfilePage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Profile />
    </Suspense>
  );
}
