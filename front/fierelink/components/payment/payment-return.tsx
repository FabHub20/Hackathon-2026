"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState } from "react";

import { Notice } from "@/components/ui/notice";
import type { ActionState } from "@/lib/api/errors";

export type PaymentReturnStatus = "success" | "cancelled" | "failed";

type Texts = {
  checking: string;
  confirmed: string;
  pending: string;
  cancelled: string;
  failed: string;
  error: string;
};

/**
 * Shown when the payer comes back from Klarna (`?payment=...`). On success, asks the API to
 * confirm the payment with Klarna, then reloads the file; the query is removed from the address.
 */
export function PaymentReturn({
  status,
  confirm,
  texts,
}: {
  status: PaymentReturnStatus;
  confirm: () => Promise<ActionState>;
  texts: Texts;
}) {
  const router = useRouter();
  const [result, setResult] = useState<"checking" | "paid" | "pending" | "error">("checking");
  const started = useRef(false);

  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
    if (status !== "success" || started.current) return;
    started.current = true;
    startTransition(async () => {
      const outcome = await confirm();
      setResult(
        outcome.status === "success" ? (outcome.message === "paid" ? "paid" : "pending") : "error",
      );
      router.refresh();
    });
  }, [status, confirm, router]);

  if (status === "cancelled") return <Notice>{texts.cancelled}</Notice>;
  if (status === "failed") return <Notice tone="error">{texts.failed}</Notice>;
  if (result === "checking") return <Notice>{texts.checking}</Notice>;
  if (result === "paid") return <Notice tone="success">{texts.confirmed}</Notice>;
  if (result === "pending") return <Notice>{texts.pending}</Notice>;
  return <Notice tone="error">{texts.error}</Notice>;
}
