"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, startTransition, useEffect, useState } from "react";

import { useBrowserValue } from "@/lib/use-browser-value";


/**
 * Moves the token of a freshly opened personal link into a session cookie, removes it from the
 * address bar, then shows the file. Nothing is shown until the fragment has been read.
 */
export function AccessGate({
  remember,
  loading,
  opening,
  children,
}: {
  remember: (token: string) => Promise<void>;
  loading: string;
  opening: string;
  children: ReactNode;
}) {
  const router = useRouter();
  // Token from the "#token=..." fragment; undefined when the page was opened without one.
  const token = useBrowserValue(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? undefined,
  );
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!token) return;
    startTransition(async () => {
      await remember(token);
      window.history.replaceState(null, "", window.location.pathname);
      startTransition(() => {
        router.refresh();
        setOpened(true);
      });
    });
  }, [token, remember, router]);

  if (token === null) return <p className="text-lg">{loading}</p>;
  if (token && !opened) {
    return (
      <p role="status" className="text-lg">
        {opening}
      </p>
    );
  }
  return children;
}
