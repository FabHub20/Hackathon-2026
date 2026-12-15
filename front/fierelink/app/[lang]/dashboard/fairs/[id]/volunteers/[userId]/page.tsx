import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection } from "@/components/dashboard/shell";
import { AvailabilityForm } from "@/components/volunteers/availability-form";
import { MemberSkillsForm } from "@/components/volunteers/member-skills-form";
import { api } from "@/lib/api/client";
import { fairDay, requestTime } from "@/lib/fair-time";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";
import { getFair, getMembers, getSkills } from "@/lib/planning-data";
import { expectData, requireUser } from "@/lib/session";

import { saveAvailabilities, saveMemberSkills } from "@/app/[lang]/dashboard/me/actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/volunteers/[userId]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.volunteersTitle };
}

/** An organizer fills in skills and availability for a volunteer who does not use the app. */
async function VolunteerEditor({ params }: Props) {
  const [{ id, userId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const fair = await getFair(id, headers, locale);
  const [members, skills, current, slots] = await Promise.all([
    getMembers(fair.organization_id, headers, locale),
    getSkills(fair.organization_id, headers, locale),
    expectData(
      await api.GET("/api/v1/organizations/{organization_id}/members/{user_id}/skills", {
        headers,
        params: { path: { organization_id: fair.organization_id, user_id: userId } },
      }),
      locale,
    ),
    expectData(
      await api.GET("/api/v1/fairs/{fair_id}/members/{user_id}/availabilities", {
        headers,
        params: { path: { fair_id: id, user_id: userId } },
      }),
      locale,
    ),
  ]);
  const member = members.find((item) => item.user_id === userId);
  if (!member) notFound();
  const name = member.full_name;

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/volunteers`}>{t.backToVolunteers}</BackLink>
      <h2 className="text-2xl font-bold text-text-dark">{name}</h2>
      <p className="mt-2 text-lg">{t.volunteerIntro}</p>
      {member.phone && (
        <p className="mt-2 text-lg">
          <a href={`tel:${member.phone}`} className="font-bold text-primary underline">
            {member.phone}
          </a>
        </p>
      )}
      <div className="mt-8">
        <DashboardSection id="volunteer-skills" title={t.colSkills}>
          <MemberSkillsForm
            id="volunteer-skills"
            skills={skills}
            current={current}
            action={saveMemberSkills.bind(null, fair.organization_id, userId)}
            locale={locale}
            doneMessage={fill(t.skillsSavedFor, { name })}
            t={t}
            common={dict.common}
            errors={dict.errors}
          />
        </DashboardSection>
        <DashboardSection
          id="volunteer-availability"
          title={fill(t.availabilityTitle, { fair: localized(fair.name, locale) })}
        >
          <AvailabilityForm
            id="volunteer-availability"
            fair={fair}
            today={fairDay(requestTime().toISOString())}
            slots={slots}
            action={saveAvailabilities.bind(null, id, userId)}
            locale={locale}
            doneMessage={fill(t.availabilitySavedFor, { name })}
            t={t}
            common={dict.common}
            errors={dict.errors}
          />
        </DashboardSection>
      </div>
    </>
  );
}

export default async function VolunteerPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <VolunteerEditor {...props} />
    </Suspense>
  );
}
