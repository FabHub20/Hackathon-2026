import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoginForm } from "@/components/auth/login-form";
import { CorsicaLandscapeSvg } from "@/components/ui/corsica-art";
import { api } from "@/lib/api/client";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { authHeaders } from "@/lib/session";

import { login } from "./actions";

type Props = PageProps<"/[lang]/login">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).login.title };
}

function safeNext(locale: string, next: string): string {
  const prefix = `/${isLocale(locale) ? locale : defaultLocale}/`;
  return next.startsWith(prefix) ? next : `${prefix}dashboard`;
}

async function Form({ searchParams }: Pick<Props, "searchParams">) {
  const [{ next }, locale, dict, headers] = await Promise.all([
    searchParams,
    getLocale(),
    getDictionary(),
    authHeaders(),
  ]);
  const nextPath = typeof next === "string" ? next : "";

  // If the user already has a valid session, send them straight to the dashboard.
  if (headers) {
    const { response } = await api.GET("/api/v1/auth/me", { headers });
    if (response.ok) redirect(safeNext(locale, nextPath));
  }

  return (
    <LoginForm
      action={login.bind(null, locale, nextPath)}
      t={dict.login}
      common={dict.common}
      errors={dict.errors}
    />
  );
}

export default async function LoginPage({ searchParams }: Props) {
  const dict = await getDictionary();
  const t = dict.login;
  return (
    <div className="mx-auto max-w-5xl py-2 sm:py-6">
      <div className="tactile-card-ink grid overflow-hidden lg:grid-cols-12">
        {/* Festive Corsican illustration & warm welcome panel */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-primary p-6 text-white sm:p-8 lg:col-span-5">
          <div className="relative z-10 space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3.5 py-1 text-sm font-bold text-text-dark">
              <span aria-hidden="true">★</span>
              <span>{t.welcomeBadge}</span>
            </span>
            <p className="disp text-2xl font-extrabold leading-snug text-white sm:text-3xl">
              {t.welcomeTagline}
            </p>
            <ul className="space-y-3 pt-1 text-base font-bold text-[#F3E3C3]">
              {[t.welcomeStep1, t.welcomeStep2, t.welcomeStep3].map((step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-extrabold text-text-dark"
                  >
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative -mx-8 -mb-8 mt-6 h-36 sm:h-44">
            <CorsicaLandscapeSvg className="h-full w-full" />
          </div>
        </div>

        {/* Clean, breathable login form card */}
        <div className="flex flex-col justify-center bg-bg-main p-6 sm:p-10 lg:col-span-7">
          <h1 className="disp text-3xl font-extrabold text-text-dark sm:text-4xl">{t.title}</h1>
          <p className="mt-2 text-lg text-text-body">{t.intro}</p>

          <div className="mt-8">
            <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
              <Form searchParams={searchParams} />
            </Suspense>
          </div>

          <p className="mt-8 rounded-[16px] bg-bg-surface p-4 text-base font-semibold text-text-body">
            {t.noAccount}
          </p>
        </div>
      </div>
    </div>
  );
}
