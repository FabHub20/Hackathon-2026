"use client";

import { SerwistProvider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";

// public/sw.js is written by `npm run build` (scripts/build-service-worker.mjs). It does not
// exist under `next dev`, where a worker would also serve stale cached pages while editing.
const isDevelopment = process.env.NODE_ENV === "development";

export function PwaProvider({ children }: { children: ReactNode }) {
  return (
    <SerwistProvider swUrl="/sw.js" disable={isDevelopment}>
      {children}
    </SerwistProvider>
  );
}
