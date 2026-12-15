"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { isLocale } from "@/lib/i18n/config";
import fr from "@/lib/i18n/messages/fr.json";
import it from "@/lib/i18n/messages/it.json";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { lang } = useParams<{ lang: string }>();
  // Corsican falls back to French, like the server dictionaries.
  const common = isLocale(lang) && lang === "it" ? it.common : fr.common;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert">
      <h1 className="mb-4 text-3xl font-bold text-text-dark">{common.errorTitle}</h1>
      <p className="mb-6 text-xl">{common.errorText}</p>
      <Button onClick={() => retry()}>{common.retry}</Button>
    </div>
  );
}
