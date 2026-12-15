import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { StatusBadge } from "@/components/dashboard/shell";
import { BuntingGarland } from "@/components/fair/bunting-garland";
import { FairDates } from "@/components/fair-card";
import { ButtonLink } from "@/components/ui/button";
import { loadDashboardContext } from "@/lib/dashboard-nav-data";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";

const FALLBACK_COVERS = [
  "/images/fairs/vezzani-fete.jpg",
  "/images/fairs/aregno.jpg",
  "/images/fairs/francardo.jpg",
] as const;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).dashboard.title };
}

async function Overview() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.dashboard;
  const { user, organizations, fairs } = await loadDashboardContext(locale);
  const firstName = user.full_name.trim().split(/\s+/)[0] || user.full_name;
  const firstOrg = organizations.find((o) => o.role === "organizer");

  return (
    <div className="space-y-8">
      {/* Photographic festival greeting banner unified with the fair & public page */}
      <header
        className="dash-hero-banner relative overflow-hidden rounded-[22px] bg-primary text-white shadow-[0_10px_28px_rgba(40,18,58,0.18)]"
        style={{
          backgroundImage: 'url("/images/fairs/vezzani-fete.jpg")',
          backgroundPosition: "center 35%",
          backgroundSize: "cover",
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(40,18,58,0.92) 0%, rgba(40,18,58,0.72) 55%, rgba(40,18,58,0.35) 100%)",
          }}
        />
        <div className="relative z-10">
          <BuntingGarland />
        </div>
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-6 px-6 pb-7 pt-2 sm:px-8">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3.5 py-1 text-sm font-bold text-text-dark">
              <span>Bonghjornu {firstName} !</span>
            </span>
            <h1 className="disp m-0 text-[34px] font-extrabold leading-[1.05] text-white sm:text-[44px]">
              {t.title}
            </h1>
            <p className="m-0 text-base text-white/90 sm:text-lg">
              {fill(t.hello, { name: user.full_name })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {fairs[0] && (
              <ButtonLink href={`/${locale}/dashboard/fairs/${fairs[0].id}`} variant="accent">
                {fairs[0].name} →
              </ButtonLink>
            )}
            {firstOrg && (
              <Link
                href={`/${locale}/dashboard/fairs/new?organization=${firstOrg.id}`}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-[14px] border-2 border-white px-5 text-base font-bold text-white no-underline hover:bg-white/15 hover:text-white"
              >
                + {t.createFair}
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Volunteer personal space */}
      <section
        aria-labelledby="volunteering-title"
        className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-track bg-bg-main p-6 shadow-[0_6px_20px_rgba(60,30,10,0.06)]"
      >
        <div>
          <h2 id="volunteering-title" className="disp m-0 text-2xl font-extrabold text-text-dark">
            {dict.volunteers.homeTitle}
          </h2>
          <p className="mt-1 text-base text-text-body">{dict.volunteers.volunteerNote}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={`/${locale}/dashboard/my-shifts`} variant="accent">
            {dict.volunteers.myShiftsLink}
          </ButtonLink>
          <ButtonLink href={`/${locale}/dashboard/me`} variant="secondary">
            {dict.volunteers.myProfileLink}
          </ButtonLink>
        </div>
      </section>

      {/* Organizations & fairs */}
      <section aria-labelledby="organizations-title" className="space-y-5">
        <h2 id="organizations-title" className="disp m-0 text-2xl font-extrabold text-text-dark">
          {t.organizations}
        </h2>
        {organizations.length === 0 && <p className="text-lg">{t.noOrganization}</p>}

        <div className="space-y-6">
          {organizations.map((organization) => {
            const orgFairs = fairs.filter((f) => f.organizationId === organization.id);
            return (
              <section
                key={organization.id}
                aria-labelledby={`organization-${organization.id}`}
                className="overflow-hidden rounded-[22px] border border-track bg-bg-main shadow-[0_6px_20px_rgba(60,30,10,0.06)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-track bg-secondary-light/60 p-5 sm:p-6">
                  <div>
                    <h3
                      id={`organization-${organization.id}`}
                      className="disp m-0 text-2xl font-extrabold text-text-dark"
                    >
                      {organization.name}
                    </h3>
                    <span className="mt-1.5 inline-flex items-center rounded-full bg-bg-main px-3 py-0.5 text-sm font-bold text-primary">
                      {fill(dict.volunteers.roleLabel, {
                        role: dict.enums.memberRole[organization.role],
                      })}
                    </span>
                  </div>

                  {organization.role === "organizer" && (
                    <div className="flex flex-wrap gap-2.5">
                      <ButtonLink
                        href={`/${locale}/dashboard/organizations/${organization.id}`}
                        variant="secondary"
                      >
                        {fill(dict.organization.manage, { name: organization.name })}
                      </ButtonLink>
                      <ButtonLink
                        href={`/${locale}/dashboard/organizations/${organization.id}/members`}
                        variant="secondary"
                      >
                        {fill(dict.volunteers.membersLink, { name: organization.name })}
                      </ButtonLink>
                      <ButtonLink
                        href={`/${locale}/dashboard/fairs/new?organization=${organization.id}`}
                        variant="accent"
                      >
                        + {t.createFair}
                      </ButtonLink>
                    </div>
                  )}
                </div>

                <div className="p-5 sm:p-6">
                  {organization.role !== "organizer" && (
                    <p className="text-base text-text-body">{dict.volunteers.volunteerNote}</p>
                  )}
                  {organization.role === "organizer" && (
                    <h4 className="disp m-0 text-xl font-extrabold text-text-dark">{t.fairs}</h4>
                  )}
                  {organization.role === "organizer" && orgFairs.length === 0 && (
                    <p className="mt-2 text-base text-text-body">{t.noFairs}</p>
                  )}
                  {orgFairs.length > 0 && (
                    <ul className="mt-4 grid gap-5 md:grid-cols-2">
                      {orgFairs.map((fair, idx) => {
                        const cover = fair.hasCoverImage
                          ? `/api/dashboard/fairs/${fair.id}/cover`
                          : FALLBACK_COVERS[idx % FALLBACK_COVERS.length];
                        return (
                          <li
                            key={fair.id}
                            className="lift overflow-hidden rounded-[20px] border border-track bg-bg-main shadow-[0_6px_18px_rgba(60,30,10,0.08)]"
                          >
                            <div className="tile relative h-36 bg-primary">
                              <div
                                role="img"
                                aria-label={fair.name}
                                className="tile-media absolute inset-0 bg-cover bg-center"
                                style={{ backgroundImage: `url("${cover}")` }}
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-0"
                                style={{
                                  background:
                                    "linear-gradient(180deg, rgba(40,18,58,0.18) 0%, rgba(40,18,58,0.78) 100%)",
                                }}
                              />
                              <div className="absolute right-3 top-3">
                                <StatusBadge tone={fair.status === "live" ? "success" : "primary"}>
                                  {dict.enums.fairStatus[fair.status]}
                                </StatusBadge>
                              </div>
                              <p className="disp absolute bottom-3 left-4 right-4 m-0 text-xl font-extrabold text-white">
                                {fair.name}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                              <span className="inline-flex items-center rounded-[10px] bg-violet-soft px-3 py-1 text-sm font-bold text-primary">
                                <FairDates
                                  start={fair.startDate}
                                  end={fair.endDate}
                                  locale={locale}
                                  template={dict.common.dateRange}
                                />
                              </span>
                              <Link
                                href={`/${locale}/dashboard/fairs/${fair.id}`}
                                className="btn-or inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] bg-secondary px-4 text-sm font-bold text-text-dark no-underline"
                              >
                                <span>{fill(t.openFair, { name: fair.name })}</span>
                                <span aria-hidden="true">→</span>
                              </Link>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default async function DashboardPage() {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Overview />
    </Suspense>
  );
}
