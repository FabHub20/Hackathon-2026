"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useLayoutEffect } from "react";

export type RouteShell = "hero" | "dashboard" | "standard";

const HOME_RE = /^\/[a-z]{2}\/?$/i;
const PUBLIC_FAIR_RE = /^\/[a-z]{2}\/fairs\/[^/]+\/?$/i;
const DASHBOARD_RE = /^\/[a-z]{2}\/dashboard(\/|$)/i;

export function classifyShell(pathname: string): RouteShell {
  if (HOME_RE.test(pathname) || PUBLIC_FAIR_RE.test(pathname)) return "hero";
  if (DASHBOARD_RE.test(pathname)) return "dashboard";
  return "standard";
}

/** Keeps <html data-shell="..."> in sync on every client navigation (immune to hidden <Activity> DOM). */
export function RouteShellSync() {
  const pathname = usePathname();
  const shell = classifyShell(pathname);

  useLayoutEffect(() => {
    document.documentElement.dataset.shell = shell;
  }, [shell]);

  return null;
}

/** Renders the global purple header/footer ONLY on standard public pages (/login, /register, /book, /privacy…). */
export function StandardShellOnly({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (classifyShell(pathname) !== "standard") return null;
  return <>{children}</>;
}
