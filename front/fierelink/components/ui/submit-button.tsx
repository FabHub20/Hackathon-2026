import type { ReactNode } from "react";

import { buttonClass } from "./button";

/** Disabled while sending, so a slow connection never sends the form twice. */
export function SubmitButton({
  children,
  pending,
  pendingLabel,
  variant = "primary",
}: {
  children: ReactNode;
  pending: boolean;
  pendingLabel: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant)}>
      {pending ? pendingLabel : children}
    </button>
  );
}
