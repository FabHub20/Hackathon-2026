"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { memberRoles } from "@/lib/enums";
import { choice, localizedText, text } from "@/lib/form-data";
import { apiLocales } from "@/lib/i18n/config";
import { authHeaders } from "@/lib/session";

/** Invite by e-mail (sent by the API) or by phone: the link comes back to be passed on by SMS. */
export async function createInvitation(
  organizationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const email = text(form, "email");
  const phone = text(form, "phone");
  if (!email && !phone) return errorState("missing_contact", { email: "missing", phone: "missing" });

  const { data, error, response } = await api.POST(
    "/api/v1/organizations/{organization_id}/invitations",
    {
      headers,
      params: { path: { organization_id: organizationId } },
      body: {
        email: email ?? null,
        phone: phone ?? null,
        locale: choice(form, "locale", apiLocales) ?? "fr",
        role: choice(form, "role", memberRoles) ?? "volunteer",
      },
    },
  );
  if (!response.ok || !data) return toErrorState(response.status, error);
  refresh();
  return { status: "success", message: data.link };
}

export async function revokeInvitation(invitationId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/invitations/{invitation_id}", {
    headers,
    params: { path: { invitation_id: invitationId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

function parseSkill(form: FormData) {
  const code = text(form, "code");
  const label = localizedText(form, "label");
  const errors: Record<string, string> = {};
  if (!code) errors.code = "missing";
  if (!label) errors.label_fr = "missing";
  return { errors, body: { code: code ?? "", label: label ?? {} } };
}

export async function createSkill(
  organizationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseSkill(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.POST("/api/v1/organizations/{parent_id}/skills", {
    headers,
    params: { path: { parent_id: organizationId } },
    body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function updateSkill(skillId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseSkill(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.PATCH("/api/v1/skills/{item_id}", {
    headers,
    params: { path: { item_id: skillId } },
    body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteSkill(skillId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/skills/{item_id}", {
    headers,
    params: { path: { item_id: skillId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** An organizer makes a volunteer an organizer, or the reverse; nobody changes their own role. */
export async function changeMemberRole(
  membershipId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const role = choice(form, "role", memberRoles);
  if (!role) return errorState("invalid", { role: "missing" });
  const { error, response } = await api.PATCH("/api/v1/memberships/{membership_id}", {
    headers,
    params: { path: { membership_id: membershipId } },
    body: { role },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** Removes a member (platform admin) or leaves the organization (the member themselves). */
export async function removeMember(membershipId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/memberships/{membership_id}", {
    headers,
    params: { path: { membership_id: membershipId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
