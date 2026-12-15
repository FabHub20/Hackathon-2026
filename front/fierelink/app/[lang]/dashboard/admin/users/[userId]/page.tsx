import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { MembershipForm } from "@/components/admin/membership-form";
import { UserForm } from "@/components/admin/user-form";
import { BackLink } from "@/components/back-link";
import { DashboardSection, DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { api } from "@/lib/api/client";
import { locales } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatShortDate } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import {
  addMembership,
  deactivateUser,
  eraseUser,
  reactivateUser,
  removeMembership,
  updateUser,
} from "../../actions";
import { userLabels } from "../labels";

type Props = PageProps<"/[lang]/dashboard/admin/users/[userId]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.userTitle };
}

async function UserFile({ params }: Props) {
  const [{ userId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.admin;
  const { user: me, headers } = await requireUser(locale);
  const path = { user_id: userId };
  const [user, memberships, organizations] = await Promise.all([
    api.GET("/api/v1/users/{user_id}", { headers, params: { path } }).then((r) => expectData(r, locale)),
    api.GET("/api/v1/users/{user_id}/memberships", { headers, params: { path } }).then((r) => expectData(r, locale)),
    api.GET("/api/v1/organizations", { headers }).then((r) => expectData(r, locale)),
  ]);
  const isMe = user.id === me.id;
  const joined = new Set(memberships.map((membership) => membership.organization_id));
  const available = organizations.filter((organization) => !joined.has(organization.id));
  const actionProps = {
    pendingLabel: dict.common.sending,
    errors: dict.errors,
    errorTitle: dict.common.errorSummary,
  };

  return (
    <>
      <BackLink href={`/${locale}/dashboard/admin/users`}>{t.backToUsers}</BackLink>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-bold text-text-dark">{user.full_name}</h2>
        {user.deactivated_at ? (
          <StatusBadge tone="danger">
            {fill(t.deactivatedOn, { date: formatShortDate(user.deactivated_at, locale) })}
          </StatusBadge>
        ) : (
          <StatusBadge tone="success">{t.active}</StatusBadge>
        )}
        {user.is_platform_admin && <StatusBadge tone="primary">{t.adminBadge}</StatusBadge>}
      </div>
      <p className="mb-8 text-lg">
        {user.last_login_at
          ? fill(t.lastLoginOn, { date: formatShortDate(user.last_login_at, locale) })
          : t.neverLoggedIn}
      </p>

      <DashboardSection id="user-details" title={t.detailsTitle}>
        <UserForm
          action={updateUser.bind(null, userId)}
          user={user}
          locales={locales.map((value) => ({ value, label: dict.enums.locale[value] }))}
          labels={userLabels(dict)}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
          submitLabel={dict.common.save}
          pendingLabel={dict.common.sending}
          doneMessage={t.userSaved}
        />
      </DashboardSection>

      <DashboardSection id="user-memberships" title={t.membershipsTitle} intro={t.membershipsIntro}>
        {memberships.length === 0 ? (
          <EmptyState message={t.noMemberships} />
        ) : (
          <ul className="space-y-4">
            {memberships.map((membership) => (
              <li key={membership.membership_id}>
                <DetailCard
                  title={membership.organization_name}
                  actions={
                    <>
                      <Link
                        href={`/${locale}/dashboard/organizations/${membership.organization_id}`}
                        className="inline-flex min-h-12 items-center text-lg font-semibold text-primary underline"
                      >
                        {fill(t.openOrganization, { name: membership.organization_name })}
                      </Link>
                      <ConfirmActionButton
                        action={removeMembership.bind(null, membership.membership_id)}
                        label={t.removeMembership}
                        accessibleLabel={fill(t.removeMembershipFrom, { name: membership.organization_name })}
                        question={fill(t.removeMembershipQuestion, {
                          person: user.full_name,
                          name: membership.organization_name,
                        })}
                        confirmLabel={t.confirmRemove}
                        cancelLabel={dict.records.cancel}
                        {...actionProps}
                      />
                    </>
                  }
                >
                  <p className="text-base">{fill(t.memberSince, { date: formatShortDate(membership.joined_at, locale) })}</p>
                </DetailCard>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-8">
          <DetailCard title={t.addMembershipTitle}>
            {available.length === 0 ? (
              <p className="text-lg">{t.inEveryOrganization}</p>
            ) : (
              <MembershipForm
                action={addMembership.bind(null, userId)}
                organizations={available.map((organization) => ({ value: organization.id, label: organization.name }))}
                label={t.organization}
                submitLabel={t.addMembership}
                doneMessage={t.membershipAdded}
                {...actionProps}
              />
            )}
          </DetailCard>
        </div>
      </DashboardSection>

      {!isMe && (
        <DashboardSection id="user-access" title={t.accessTitle} intro={t.accessIntro}>
          {user.deactivated_at ? (
            <ActionButton
              action={reactivateUser.bind(null, userId)}
              label={t.reactivate}
              doneMessage={t.reactivated}
              {...actionProps}
            />
          ) : (
            <ConfirmActionButton
              action={deactivateUser.bind(null, userId)}
              label={t.deactivate}
              question={fill(t.deactivateQuestion, { name: user.full_name })}
              confirmLabel={t.confirmDeactivate}
              cancelLabel={dict.records.cancel}
              doneMessage={t.deactivatedDone}
              {...actionProps}
            />
          )}
        </DashboardSection>
      )}

      {!isMe && (
        <DashboardSection id="user-erase" title={t.eraseTitle} intro={t.eraseIntro}>
          <ConfirmActionButton
            action={eraseUser.bind(null, userId, locale)}
            label={t.erase}
            question={fill(t.eraseQuestion, { name: user.full_name })}
            confirmLabel={t.confirmErase}
            cancelLabel={dict.records.cancel}
            {...actionProps}
          />
        </DashboardSection>
      )}
    </>
  );
}

export default async function AdminUserPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <UserFile {...props} />
    </Suspense>
  );
}
