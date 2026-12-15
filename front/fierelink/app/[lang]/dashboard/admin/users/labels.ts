import type { UserLabels } from "@/components/admin/user-form";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function userLabels(dict: Dictionary): UserLabels {
  const t = dict.admin;
  return {
    fullName: t.fullName,
    email: t.email,
    phone: t.phone,
    locale: t.userLocale,
    password: t.password,
    passwordHint: t.passwordHint,
    admin: t.platformAdmin,
    adminHint: t.platformAdminHint,
    optional: dict.common.optional,
  };
}
