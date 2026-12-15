import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";

import { LanguageLinks, LanguageSwitcher } from "@/components/language-switcher";
import { LegalLinks } from "@/components/legal-links";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { RouteShellSync, StandardShellOnly } from "@/components/site-chrome";
import { BrandLogo } from "@/components/ui/brand-logo";
import { NetworkBadge } from "@/components/ui/network-badge";
import { ANNOUNCER_ID } from "@/lib/announce";
import { locales } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { PUBLIC_APP_URL } from "@/lib/public-url";

import "../globals.css";
import { PwaProvider } from "../pwa-provider";

const atkinson = Atkinson_Hyperlegible({
  variable: "--font-atkinson",
  weight: ["400", "700"],
  subsets: ["latin"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  weight: ["700", "800"],
  subsets: ["latin"],
});

const ROUTE_SHELL_INIT_SCRIPT = `(function(){try{var p=location.pathname;var s=/^\\/[a-z]{2}\\/?$/i.test(p)||/^\\/[a-z]{2}\\/fairs\\/[^/]+\\/?$/i.test(p)?"hero":/^\\/[a-z]{2}\\/dashboard(\\/|$)/i.test(p)?"dashboard":"standard";document.documentElement.dataset.shell=s;}catch(e){}})();`;

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    metadataBase: new URL(PUBLIC_APP_URL),
    title: { default: dict.meta.title, template: `%s · ${dict.meta.title}` },
    description: dict.meta.description,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = await getDictionary();
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${atkinson.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-bg-surface text-text-body">
        <script dangerouslySetInnerHTML={{ __html: ROUTE_SHELL_INIT_SCRIPT }} />
        <Suspense fallback={null}>
          <RouteShellSync />
        </Suspense>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[1100] focus:rounded-xl focus:bg-secondary focus:px-5 focus:py-3 focus:text-lg focus:font-bold focus:text-text-dark"
        >
          {dict.layout.skipToContent}
        </a>

        <div className="flex min-h-full flex-1 flex-col">
          <Suspense fallback={null}>
            <StandardShellOnly>
              <header className="site-global-header sticky top-0 z-[450] bg-primary text-text-light shadow-[0_4px_18px_rgba(40,18,58,0.18)] print:hidden">
                <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-10 lg:flex-nowrap">
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/${locale}`}
                      className="inline-flex min-h-[48px] items-center rounded-xl pr-2 no-underline transition-transform hover:-translate-y-0.5"
                    >
                      <BrandLogo title={dict.meta.title} inverted />
                    </Link>
                    <div className="hidden sm:block">
                      <NetworkBadge
                        onlineLabel={dict.layout.online}
                        offlineLabel={dict.layout.offline}
                      />
                    </div>
                  </div>

                  <nav aria-label={dict.layout.mainNav} className="hidden md:block">
                    <ul className="flex items-center gap-1 text-base">
                      <li>
                        <Link
                          href={`/${locale}`}
                          className="inline-flex min-h-[48px] items-center gap-2 rounded-[10px] px-4 font-bold text-text-light no-underline transition-colors hover:bg-white/15"
                        >
                          <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
                          </svg>
                          <span>{dict.layout.home}</span>
                        </Link>
                      </li>
                      <li>
                        <Link
                          href={`/${locale}/dashboard`}
                          prefetch={false}
                          className="inline-flex min-h-[48px] items-center gap-2 rounded-[10px] px-4 font-bold text-text-light no-underline transition-colors hover:bg-white/15"
                        >
                          <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                            <rect x="3" y="3" width="7" height="7" rx="1.5" />
                            <rect x="14" y="3" width="7" height="7" rx="1.5" />
                            <rect x="14" y="14" width="7" height="7" rx="1.5" />
                            <rect x="3" y="14" width="7" height="7" rx="1.5" />
                          </svg>
                          <span>{dict.layout.organizerSpace}</span>
                        </Link>
                      </li>
                    </ul>
                  </nav>

                  <div className="flex items-center gap-2.5">
                    <Suspense
                      fallback={<LanguageLinks label={dict.layout.language} current={locale} />}
                    >
                      <LanguageSwitcher label={dict.layout.language} current={locale} />
                    </Suspense>
                  </div>
                </div>
              </header>
            </StandardShellOnly>
          </Suspense>

          <main id="main" tabIndex={-1} className="site-main-container flex-1">
            <PwaProvider>{children}</PwaProvider>
          </main>

          <Suspense fallback={null}>
            <StandardShellOnly>
              <footer className="site-global-footer mt-14 border-t border-track bg-bg-surface pb-20 md:pb-0 print:hidden">
                <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-6 text-base text-text-body sm:px-10">
                  <div className="flex items-center gap-3">
                    <BrandLogo title={dict.meta.title} />
                    <span className="hidden sm:inline">· {dict.layout.footer}</span>
                  </div>
                  <LegalLinks locale={locale} dict={dict} />
                </div>
              </footer>
            </StandardShellOnly>
          </Suspense>
        </div>

        <Suspense fallback={null}>
          <MobileBottomNav locale={locale} t={dict.layout} />
        </Suspense>
        <div id={ANNOUNCER_ID} role="status" className="sr-only" />
      </body>
    </html>
  );
}
