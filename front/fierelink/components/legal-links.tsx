import Link from "next/link";

import { ACCESSIBILITY_AUDIT } from "@/lib/accessibility";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";

const linkClass =
  "inline-flex min-h-[44px] items-center font-bold text-primary underline hover:text-primary-deep";

/** Links every page must offer: accessibility statement (legal mention with the audited rate), site map, personal data. */
export function LegalLinks({ locale, dict, className = "" }: { locale: Locale; dict: Dictionary; className?: string }) {
  const status = dict.accessibility[`status_${ACCESSIBILITY_AUDIT.status}`];
  return (
    <ul className={`m-0 flex list-none flex-wrap items-center gap-x-5 gap-y-1 p-0 ${className}`}>
      <li>
        <Link href={`/${locale}/accessibility`} className={linkClass}>
          {fill(dict.accessibility.mention, { status, rate: ACCESSIBILITY_AUDIT.rate })}
        </Link>
      </li>
      <li>
        <Link href={`/${locale}/sitemap`} className={linkClass}>
          {dict.sitemap.title}
        </Link>
      </li>
      <li>
        <Link href={`/${locale}/privacy`} className={linkClass}>
          {dict.layout.privacy}
        </Link>
      </li>
    </ul>
  );
}
