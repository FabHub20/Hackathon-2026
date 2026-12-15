"use client";

import { type ReactNode, useEffect, useRef } from "react";

/** Replaces a sent form; its title takes the focus so screen readers read the outcome. */
export function SuccessPanel({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  /** A follow-up action, such as starting again. */
  children?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div role="status" className="rounded-xl border-2 border-success bg-success-light p-6 text-text-dark">
      <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">
        {title}
      </h2>
      <p className="mt-3 text-lg">{text}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
