import Link from "next/link";
import type { ReactNode } from "react";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <p className="mb-6 text-base print:hidden">
      <Link
        href={href}
        className="inline-flex min-h-[46px] items-center gap-2 rounded-[12px] border border-track bg-bg-main px-4 py-2 font-bold text-primary no-underline shadow-[0_2px_8px_rgba(60,30,10,0.05)] transition-colors hover:border-primary hover:bg-violet-soft"
      >
        <span aria-hidden="true">←</span>
        <span>{children}</span>
      </Link>
    </p>
  );
}
