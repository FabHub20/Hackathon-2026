import Link from "next/link";

import { BuntingGarland } from "@/components/fair/bunting-garland";
import { FairDates } from "@/components/fair-card";
import { StatCard, StatGrid, StatusBadge } from "@/components/dashboard/shell";
import { ShiftFillMatrix } from "@/components/dashboard/shift-fill-matrix";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { formatMoney, localized } from "@/lib/i18n/format";

type PriorityCard = {
  id: string;
  urgent: boolean;
  title: string;
  body: string;
  cta: string;
  href: string;
};

function daysUntil(startDate: string): number {
  const start = new Date(`${startDate}T09:00:00`);
  return Math.ceil((start.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

/**
 * Full organizer overview board matching Screenshots 2 & 3:
 * Photographic bunting greeting banner -> « Préparation de la foire » progress card
 * -> « À faire en priorité » cards -> « Remplissage des créneaux » interactive matrix.
 */
export function FairOverviewBoard({
  fair,
  userFirstName,
  locale,
  dict,
  sites,
  zonesCount,
  standsCount,
  registrations,
  pricing,
  shifts,
  ordersToOrderCount,
  programCount,
}: {
  fair: Schemas["FairRead"];
  userFirstName: string;
  locale: Locale;
  dict: Dictionary;
  sites: Schemas["SiteRead"][];
  zonesCount: number;
  standsCount: number;
  registrations: Schemas["RegistrationRead"][];
  pricing?: Schemas["FairPricingRead"];
  shifts: Schemas["ShiftPlan"][];
  ordersToOrderCount: number;
  programCount: number;
}) {
  const base = `/${locale}/dashboard/fairs/${fair.id}`;
  const t = dict.dashboard;
  const fairName = localized(fair.name, locale);
  const heroBg = fair.has_cover_image
    ? `/api/dashboard/fairs/${fair.id}/cover`
    : "/images/fairs/vezzani-fete.jpg";

  const diffDays = daysUntil(fair.start_date);
  const countdownText = diffDays > 0 ? `J-${diffDays}` : dict.enums.fairStatus[fair.status];
  const primarySite = sites[0]?.name;

  const toReview = registrations.filter((r) => r.status === "submitted").length;
  const toCallBack = registrations.filter((r) => r.status === "to_call_back").length;
  const confirmed = registrations.filter((r) => r.status === "confirmed").length;
  const emptyShifts = shifts.filter((s) => s.active_count === 0);

  // Compute fair preparation steps (real data)
  const checklist = [
    { done: sites.length > 0, label: "Ajouter un site sur la carte", href: `${base}/settings` },
    { done: Boolean(pricing), label: "Configurer les tarifs de la foire", href: `${base}/settings` },
    { done: zonesCount > 0, label: "Dessiner les zones du plan", href: `${base}/map` },
    { done: standsCount > 0, label: "Créer les stands numérotés", href: `${base}/map` },
    { done: programCount > 0, label: "Ajouter les animations au programme", href: `${base}/program` },
    {
      done: Boolean(fair.program_published_at),
      label: "Publier le programme des animations",
      href: `${base}/program`,
    },
    { done: shifts.length > 0, label: "Créer les créneaux bénévoles", href: `${base}/shifts/new` },
    { done: fair.status !== "draft", label: "Ouvrir la foire au public", href: `${base}/settings` },
  ];
  const doneSteps = checklist.filter((s) => s.done).length;
  const progressPct = Math.round((doneSteps / checklist.length) * 100);
  const nextRecommended = checklist.find((s) => !s.done) ?? {
    label: "Suivre les exposants et bénévoles",
    href: `${base}/exhibitors`,
  };

  // Build real-data priority cards (exact Urgent / Cette semaine pattern from Screenshot 2)
  const priorities: PriorityCard[] = [];
  if (emptyShifts.length > 0) {
    priorities.push({
      id: "empty-shifts",
      urgent: true,
      title: `${emptyShifts.length} créneau(x) sans personne`,
      body: emptyShifts
        .slice(0, 3)
        .map((s) => localized(s.title, locale))
        .join(", "),
      cta: "Trouver des bénévoles",
      href: `${base}/shifts`,
    });
  }
  if (toCallBack > 0) {
    priorities.push({
      id: "callback",
      urgent: true,
      title: `${toCallBack} exposant(s) à rappeler`,
      body: "Des dossiers attendent un appel de confirmation ou une précision.",
      cta: "Voir la liste",
      href: `${base}/exhibitors?filter=to_call_back`,
    });
  }
  if (!pricing) {
    priorities.push({
      id: "pricing",
      urgent: true,
      title: "Tarifs de la foire à définir",
      body: "Configurez le forfait exposant et le tarif d'entrée visiteur.",
      cta: "Configurer les tarifs",
      href: `${base}/settings`,
    });
  }
  if (ordersToOrderCount > 0) {
    priorities.push({
      id: "orders",
      urgent: false,
      title: `${ordersToOrderCount} commande(s) à valider`,
      body: "Location de chapiteaux, matériel, boissons et logistique de la foire.",
      cta: "Voir les commandes",
      href: `${base}/orders`,
    });
  }
  if (toReview > 0) {
    priorities.push({
      id: "review",
      urgent: false,
      title: `${toReview} dossier(s) exposant à examiner`,
      body: "Vérifiez les pièces justificatives et attribuez un stand sur le plan.",
      cta: "Examiner les dossiers",
      href: `${base}/exhibitors?filter=submitted`,
    });
  }
  if (!fair.program_published_at) {
    priorities.push({
      id: "program",
      urgent: false,
      title: "Programme à publier",
      body: "Rendez les concerts, ateliers et démonstrations visibles aux visiteurs.",
      cta: "Gérer le programme",
      href: `${base}/program`,
    });
  }
  if (priorities.length === 0) {
    priorities.push({
      id: "ready",
      urgent: false,
      title: "Tout est à jour sur cette foire",
      body: "Continuez à suivre les inscriptions, les bénévoles et le bilan budgétaire.",
      cta: "Ouvrir le plan",
      href: `${base}/map`,
    });
  }

  return (
    <div className="space-y-7">
      {/* 1. Photographic greeting banner with swaying bunting (Screenshot 2) */}
      <section
        aria-labelledby="fair-dash-greeting"
        className="dash-hero-banner relative overflow-hidden rounded-[22px] bg-primary text-white shadow-[0_10px_28px_rgba(40,18,58,0.18)]"
        style={{
          backgroundImage: `url("${heroBg}")`,
          backgroundPosition: "center 35%",
          backgroundSize: "cover",
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(40,18,58,0.92) 0%, rgba(40,18,58,0.74) 55%, rgba(40,18,58,0.35) 100%)",
          }}
        />
        <div className="relative z-10">
          <BuntingGarland />
        </div>
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-5 px-6 pb-7 pt-2 sm:px-8">
          <div className="space-y-2">
            <p className="m-0 inline-flex flex-wrap items-center gap-2 rounded-full bg-secondary px-3.5 py-1 text-sm font-bold text-text-dark">
              <span>{countdownText}</span>
              <span aria-hidden="true">·</span>
              <FairDates
                start={fair.start_date}
                end={fair.end_date}
                locale={locale}
                template={dict.common.dateRange}
              />
              {primarySite && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{primarySite}</span>
                </>
              )}
            </p>
            <h2
              id="fair-dash-greeting"
              className="disp m-0 text-[32px] font-extrabold leading-[1.05] text-white sm:text-[42px]"
            >
              Bonghjornu {userFirstName} !
            </h2>
            <p className="m-0 text-base text-white/90 sm:text-lg">
              {fairName} — voici où en est votre foire aujourd&apos;hui.
            </p>
          </div>

          <Link
            href={`${base}/shifts/new`}
            className="btn-or inline-flex min-h-[52px] items-center gap-2 rounded-[14px] bg-secondary px-5 text-base font-bold text-text-dark no-underline hover:text-text-dark"
          >
            <span aria-hidden="true">+</span>
            <span>Ajouter un créneau</span>
          </Link>
        </div>
      </section>

      {/* 2. « Préparation de la foire » progress card (Screenshot 2) */}
      <section
        aria-labelledby="prep-progress"
        className="grid items-center gap-6 rounded-[20px] border border-track bg-bg-main p-6 shadow-[0_6px_20px_rgba(60,30,10,0.06)] lg:grid-cols-12"
      >
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="prep-progress" className="disp m-0 text-xl font-extrabold text-text-dark">
              Préparation de la foire
            </h2>
            <StatusBadge tone={pricing ? "success" : "warning"}>
              {pricing
                ? `${t.pricingConfigured} (${formatMoney(pricing.base_fee, locale)})`
                : t.pricingMissing}
            </StatusBadge>
          </div>
          <p className="m-0 text-base text-text-body">
            {doneSteps} étapes terminées sur {checklist.length}
          </p>
          <div
            role="progressbar"
            aria-label="Préparation de la foire"
            aria-valuenow={doneSteps}
            aria-valuemin={0}
            aria-valuemax={checklist.length}
            className="h-3 overflow-hidden rounded-full bg-violet-soft"
          >
            <div
              className="grow h-full rounded-full bg-primary"
              style={{ width: `${Math.max(progressPct, 8)}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] bg-secondary-light p-4 lg:col-span-5">
          <div className="min-w-0 flex-1">
            <p className="m-0 text-sm font-extrabold text-text-dark">Prochaine étape conseillée</p>
            <p className="mt-0.5 text-base text-text-body">{nextRecommended.label}</p>
          </div>
          <Link
            href={nextRecommended.href}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[12px] border-[1.5px] border-primary/40 bg-bg-main px-4 text-base font-bold text-primary no-underline hover:border-primary hover:bg-violet-soft"
          >
            <span>Y aller</span>
            <span aria-hidden="true">›</span>
          </Link>
        </div>
      </section>

      {/* 3. « À faire en priorité » cards (Screenshot 2) */}
      <section aria-labelledby="priorities-title" className="space-y-4">
        <h2 id="priorities-title" className="disp m-0 text-2xl font-extrabold text-text-dark">
          À faire en priorité
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {priorities.map((card) => (
            <article
              key={card.id}
              className="flex flex-col justify-between rounded-[20px] border border-track bg-bg-main p-5 shadow-[0_4px_14px_rgba(60,30,10,0.05)]"
            >
              <div>
                <span
                  className={
                    card.urgent
                      ? "inline-flex items-center gap-1.5 rounded-full bg-danger-light px-3 py-1 text-xs font-extrabold text-danger"
                      : "inline-flex items-center gap-1.5 rounded-full bg-violet-soft px-3 py-1 text-xs font-extrabold text-primary"
                  }
                >
                  <span>{card.urgent ? "Urgent" : "Cette semaine"}</span>
                </span>
                <h3 className="mt-3 text-lg font-extrabold leading-snug text-text-dark">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-text-body">{card.body}</p>
              </div>
              <div className="mt-5">
                <Link
                  href={card.href}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border-[1.5px] border-primary/40 bg-bg-main px-4 text-sm font-bold text-primary no-underline hover:border-primary hover:bg-violet-soft"
                >
                  <span>{card.cta}</span>
                  <span aria-hidden="true">›</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 4. « Remplissage des créneaux » interactive matrix (Screenshot 3) */}
      <ShiftFillMatrix fairId={fair.id} shifts={shifts} locale={locale} />

      {/* 5. Compact fair KPIs */}
      <section aria-labelledby="overview-stats" className="space-y-4">
        <h2 id="overview-stats" className="disp m-0 text-2xl font-extrabold text-text-dark">
          {t.overviewTitle}
        </h2>
        <StatGrid>
          <StatCard label={t.statSites} value={sites.length} />
          <StatCard label={t.statZones} value={zonesCount} />
          <StatCard label={t.statStands} value={standsCount} />
          <StatCard label={t.statRegistrations} value={registrations.length} tone="accent" />
          <StatCard
            label={t.statToReview}
            value={toReview}
            tone={toReview > 0 ? "warning" : "neutral"}
          />
          <StatCard
            label={t.statToCallBack}
            value={toCallBack}
            tone={toCallBack > 0 ? "warning" : "neutral"}
          />
          <StatCard label={t.statConfirmed} value={confirmed} />
        </StatGrid>
      </section>
    </div>
  );
}
