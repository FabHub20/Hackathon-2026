import { ButtonLink } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";

export function MetricLink({ site, locale }: { site: string; locale: Locale }) {
  const labels = {
    fr: "Ouvrir le plan métrique · brouillon séparé",
    en: "Open metric plan · separate draft",
    it: "Apri pianta metrica · bozza separata",
    co: "Apre u pianu metricu · abbozzu separatu",
  };
  return (
    <ButtonLink variant="secondary" href={`?site=${site}&atelier=${site}`}>
      {labels[locale]}
    </ButtonLink>
  );
}
