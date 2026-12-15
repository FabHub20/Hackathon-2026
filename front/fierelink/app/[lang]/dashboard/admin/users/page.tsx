import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { UserForm } from "@/components/admin/user-form";
import { type Column, DataTable } from "@/components/dashboard/data-table";
import { DashboardSection, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/types";
import { locales } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatShortDate } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { createUser } from "../actions";
import { userLabels } from "./labels";

type Props = PageProps<"/[lang]/dashboard/admin/users">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).admin.usersTitle };
}

async function Users({ searchParams }: Props) {
  const [query, locale, dict] = await Promise.all([searchParams, getLocale(), getDictionary()]);
  const t = dict.admin;
  const { headers } = await requireUser(locale);
  const search = (Array.isArray(query.q) ? query.q[0] : query.q)?.trim().slice(0, 100) ?? "";
  const users = expectData(
    await api.GET("/api/v1/users", { headers, params: { query: { q: search || undefined, limit: 200 } } }),
    locale,
  );
  const columns: Column<Schemas["UserRead"]>[] = [
    {
      key: "name",
      header: t.fullName,
      isRowHeader: true,
      cell: (user) => (
        <Link href={`/${locale}/dashboard/admin/users/${user.id}`} className="text-primary underline">
          {user.full_name}
        </Link>
      ),
    },
    { key: "email", header: t.email, cell: (user) => user.email },
    {
      key: "state",
      header: t.accountState,
      cell: (user) => (
        <div className="flex flex-wrap gap-2">
          {user.deactivated_at ? (
            <StatusBadge tone="danger">{t.deactivated}</StatusBadge>
          ) : (
            <StatusBadge tone="success">{t.active}</StatusBadge>
          )}
          {user.is_platform_admin && <StatusBadge tone="primary">{t.adminBadge}</StatusBadge>}
        </div>
      ),
    },
    {
      key: "login",
      header: t.lastLogin,
      cell: (user) => (user.last_login_at ? formatShortDate(user.last_login_at, locale) : t.neverLoggedIn),
    },
  ];

  return (
    <>
      <DashboardSection id="users" title={t.usersTitle} intro={t.usersIntro}>
        <form method="get" role="search" className="mb-6 flex flex-wrap items-end gap-4">
          <div className="min-w-64 grow">
            <label htmlFor="user-search" className="block text-lg font-semibold text-text-dark">
              {t.search}
            </label>
            <p id="user-search-hint" className="text-base">
              {t.searchHint}
            </p>
            <input
              id="user-search"
              name="q"
              type="search"
              maxLength={100}
              defaultValue={search}
              aria-describedby="user-search-hint"
              className="mt-2 min-h-[52px] w-full rounded-[12px] border border-[#8C7B66] bg-bg-main px-4 text-lg text-text-dark focus:border-primary"
            />
          </div>
          <Button type="submit">{t.searchButton}</Button>
        </form>
        <p role="status" className="mb-4 text-lg">
          {search ? fill(t.resultsFor, { count: users.length, q: search }) : fill(t.resultCount, { count: users.length })}
        </p>
        {users.length === 0 ? (
          <EmptyState message={t.noUsers} />
        ) : (
          <DataTable id="users-table" caption={t.usersTitle} columns={columns} rows={users} rowKey={(user) => user.id} />
        )}
      </DashboardSection>
      <DashboardSection id="new-user" title={t.newUser} intro={t.newUserIntro}>
        <UserForm
          action={createUser.bind(null, locale)}
          locales={locales.map((value) => ({ value, label: dict.enums.locale[value] }))}
          labels={userLabels(dict)}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
          submitLabel={t.createUser}
          pendingLabel={dict.common.sending}
        />
      </DashboardSection>
    </>
  );
}

export default async function AdminUsersPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Users {...props} />
    </Suspense>
  );
}
