"use client";

import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog, for lists and QR codes meant to be printed. */
export function PrintButton({ label }: { label: string }) {
  return (
    <Button type="button" variant="secondary" className="print:hidden" onClick={() => window.print()}>
      {label}
    </Button>
  );
}
