import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import { type BadgeTone, DashboardSection, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { InviteForm } from "@/components/volunteers/invite-form";
import { RoleForm } from "@/components/volunteers/role-form";
import { SkillsCatalog } from "@/components/volunteers/skills-catalog";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import type { Schemas } from "@/lib/api/types";
import { memberRoles } from "@/lib/enums";
import { requestTime } from "@/lib/fair-time";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatShortDate } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import {
  changeMemberRole,
  createInvitation,
  createSkill,
  deleteSkill,
  removeMember,
  revokeInvitation,
  updateSkill,
} from "./actions";

type Props = PageProps<"/[lang]/dashboard/organizations/[id]/members">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.membersList };
}

type InvitationState = "pending" | "accepted" | "expired";

const invitationTone: Record<InvitationState, BadgeTone> = {
  pending: "primary",
  accepted: "success",
  expired: "neutral",
};

function invitationState(invitation: Schemas["InvitationRead"], now: number): InvitationState {
  if (invitation.accepted_at) return "accepted";
  return Date.parse(invitation.expires_at) < now ? "expired" : "pending";
}

async function Members({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { user, headers } = await requireUser(locale);
  const membership = user.organizations.find((item) => item.id === id);
  // Only organizers manage members (platform admins count as organizers); the API refuses others too.
  if (!user.is_platform_admin && membership?.role !== "organizer") notFound();
  const organization = expectData(
    await api.GET("/api/v1/organizations/{organization_id}", {
      headers,
      params: { path: { organization_id: id } },
    }),
    locale,
  );
  const roles = memberRoles.map((value) => ({ value, label: dict.enums.memberRole[value] }));

  const [members, invitations, skills] = await Promise.all([
    expectData(
      await api.GET("/api/v1/organizations/{organization_id}/members", {
        headers,
        params: { path: { organization_id: id } },
      }),
      locale,
    ),
    expectData(
      await api.GET("/api/v1/organizations/{organization_id}/invitations", {
        headers,
        params: { path: { organization_id: id } },
      }),
      locale,
    ),
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/organizations/{parent_id}/skills", {
          headers,
          params: { path: { parent_id: id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
  ]);

  const now = requestTime().getTime();
  const memberColumns: Column<Schemas["MemberRead"]>[] = [
    {
      key: "name",
      header: t.memberName,
      isRowHeader: true,
      cell: (member) => (member.user_id === user.id ? `${member.full_name} ${t.you}` : member.full_name),
    },
    {
      key: "email",
      header: t.memberEmail,
      cell: (member) => (
        <a href={`mailto:${member.email}`} className="text-primary underline">
          {member.email}
        </a>
      ),
    },
    {
      key: "phone",
      header: t.memberPhone,
      cell: (member) =>
        member.phone && (
          <a href={`tel:${member.phone}`} className="text-primary underline">
            {member.phone}
          </a>
        ),
    },
    {
      key: "role",
      header: t.memberRole,
      cell: (member) =>
        member.user_id === user.id ? (
          dict.enums.memberRole[member.role]
        ) : (
          <RoleForm
            id={member.membership_id}
            name={member.full_name}
            role={member.role}
            roles={roles}
            action={changeMemberRole.bind(null, member.membership_id)}
            t={t}
            common={dict.common}
            errors={dict.errors}
          />
        ),
    },
    {
      key: "joined",
      header: t.memberJoined,
      cell: (member) => formatShortDate(member.joined_at, locale),
    },
    {
      key: "remove",
      header: t.colActions,
      cell: (member) => {
        const isMe = member.user_id === user.id;
        // The API lets a member leave; removing someone else is for platform admins.
        if (!isMe && !user.is_platform_admin) return null;
        const m = dict.members;
        return (
          <ConfirmActionButton
            action={removeMember.bind(null, member.membership_id)}
            label={isMe ? m.leave : m.remove}
            accessibleLabel={isMe ? m.leave : fill(m.removeNamed, { name: member.full_name })}
            question={isMe ? m.leaveQuestion : fill(m.removeQuestion, { name: member.full_name })}
            confirmLabel={isMe ? m.confirmLeave : m.confirmRemove}
            cancelLabel={dict.records.cancel}
            pendingLabel={dict.common.sending}
            errors={dict.errors}
            errorTitle={dict.common.errorSummary}
          />
        );
      },
    },
  ];

  const invitationColumns: Column<Schemas["InvitationRead"]>[] = [
    {
      key: "contact",
      header: t.invitationContact,
      isRowHeader: true,
      cell: (invitation) => [invitation.email, invitation.phone].filter(Boolean).join(" · "),
    },
    {
      key: "role",
      header: t.memberRole,
      cell: (invitation) => dict.enums.memberRole[invitation.role],
    },
    {
      key: "state",
      header: t.invitationState,
      cell: (invitation) => {
        const value = invitationState(invitation, now);
        const labels = { pending: t.invitationPending, accepted: t.invitationAccepted, expired: t.invitationExpired };
        return <StatusBadge tone={invitationTone[value]}>{labels[value]}</StatusBadge>;
      },
    },
    {
      key: "expires",
      header: t.invitationExpires,
      cell: (invitation) => formatShortDate(invitation.expires_at, locale),
    },
    {
      key: "actions",
      header: t.colActions,
      cell: (invitation) =>
        !invitation.accepted_at && (
          <ActionButton
            action={revokeInvitation.bind(null, invitation.id)}
            label={t.revoke}
            pendingLabel={dict.common.sending}
            doneMessage={t.revoked}
            errors={dict.errors}
            errorTitle={dict.common.errorSummary}
            variant="secondary"
          />
        ),
    },
  ];

  return (
    <>
      {/* The association layout already shows the way back, its name and its tabs. */}
      <DashboardSection id="invite" title={t.inviteTitle}>
        <InviteForm
          action={createInvitation.bind(null, id)}
          locale={locale}
          organizationName={organization.name}
          roles={roles}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </DashboardSection>

      <DashboardSection id="members-list" title={fill(t.membersTitle, { name: organization.name })} intro={t.roleHint}>
        {members.length === 0 ? (
          <EmptyState message={t.noMembers} />
        ) : (
          <DataTable
            id="members"
            caption={t.membersList}
            columns={memberColumns}
            rows={members}
            rowKey={(member) => member.membership_id}
          />
        )}
      </DashboardSection>

      <DashboardSection id="invitations" title={t.invitationsTitle}>
        {invitations.length === 0 ? (
          <EmptyState message={t.noInvitations} />
        ) : (
          <DataTable
            id="invitations-table"
            caption={t.invitationsTitle}
            columns={invitationColumns}
            rows={invitations}
            rowKey={(invitation) => invitation.id}
          />
        )}
      </DashboardSection>

      <DashboardSection id="skills-catalog" title={t.skillsCatalogTitle} intro={t.skillsCatalogIntro}>
        <SkillsCatalog
          skills={skills}
          locale={locale}
          onCreate={createSkill.bind(null, id)}
          onUpdate={updateSkill}
          onDelete={deleteSkill}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </DashboardSection>
    </>
  );
}

export default async function MembersPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Members {...props} />
    </Suspense>
  );
}
