import Link from "next/link";
import type { ComponentPropsWithRef, ReactNode } from "react";

type Variant = "primary" | "secondary" | "accent";

const base =
  "inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2.5 rounded-[14px] px-6 py-3 text-center text-lg font-bold no-underline disabled:cursor-not-allowed disabled:opacity-65";

const variants: Record<Variant, string> = {
  primary: "btn bg-primary text-white hover:text-white",
  secondary:
    "border-2 border-primary/25 bg-bg-main text-primary transition-colors hover:border-primary hover:bg-violet-soft hover:text-primary-deep",
  accent: "btn-or bg-secondary text-text-dark hover:text-text-dark",
};

export function buttonClass(variant: Variant = "primary"): string {
  return `${base} ${variants[variant]}`;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentPropsWithRef<"button"> & { variant?: Variant }) {
  return <button className={`${buttonClass(variant)} ${className}`} {...props} />;
}

export function ButtonLink({
  href,
  variant = "primary",
  children,
}: {
  href: string;
  variant?: Variant;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant)}>
      {children}
    </Link>
  );
}
