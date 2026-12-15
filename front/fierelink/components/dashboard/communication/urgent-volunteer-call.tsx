"use client";

import { useActionState, useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { type ActionState, idle } from "@/lib/api/errors";

type Responder = {
  user_id: string;
  full_name: string;
  phone: string | null;
  status: "available" | "unavailable";
  responded_at: string;
};

type AnnouncementResponses = {
  announcement_id: string;
  available_count: number;
  unavailable_count: number;
  responses: Responder[];
};

const PRESETS = [
  {
    id: "parking",
    label: "Parking",
    title: "Besoin de renfort au Parking Nord",
    body: "Beaucoup de voitures arrivent en ce moment au Parking Nord. Êtes-vous disponible pour venir aider au guidage ?",
  },
  {
    id: "stand",
    label: "Stands",
    title: "Renfort demandé aux Stands producteurs",
    body: "Un exposant a besoin d'un coup de main pour l'installation sur le chapiteau. Êtes-vous disponible maintenant ?",
  },
  {
    id: "bar",
    label: "Buvette",
    title: "Coup de feu à la Buvette",
    body: "Forte affluence à la buvette et aux marrons chauds ! Quelqu'un est-il disponible pour renforcer l'équipe ?",
  },
  {
    id: "reception",
    label: "Accueil",
    title: "Renfort à l'Accueil visiteurs",
    body: "File d'attente à l'entrée principale. Pouvez-vous venir prêter main-forte à l'accueil ?",
  },
];

/**
 * Organizer panel to send a one-click push alert to all volunteers of the fair
 * and watch their "Disponible" / "Indisponible" responses arrive in real time.
 */
export function UrgentVolunteerCall({
  fairId,
  announcements,
  onSend,
}: {
  fairId: string;
  announcements: { id: string; title: string; publishedAt: string | null; audience: string }[];
  onSend: (state: ActionState, form: FormData) => Promise<ActionState>;
}) {
  const [title, setTitle] = useState(PRESETS[0].title);
  const [body, setBody] = useState(PRESETS[0].body);
  const [state, formAction, pending] = useActionState(onSend, idle);
  const [responsesById, setResponsesById] = useState<Record<string, AnnouncementResponses>>({});

  const fetchResponses = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/dashboard/fairs/${encodeURIComponent(fairId)}/announcement-responses`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const list = (await res.json()) as AnnouncementResponses[];
      const map: Record<string, AnnouncementResponses> = {};
      for (const item of list) map[item.announcement_id] = item;
      setResponsesById(map);
    } catch {
      // Ignore transient network errors; next poll retries.
    }
  }, [fairId]);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void fetchResponses();
    }, 0);
    const timer = window.setInterval(() => {
      void fetchResponses();
    }, 3000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [fetchResponses]);

  const volunteerCalls = announcements.filter(
    (item) => item.audience === "organizers" && item.publishedAt !== null,
  );

  return (
    <div className="mb-8 rounded-[22px] border-2 border-primary/25 bg-bg-main p-6 shadow-[0_8px_24px_rgba(60,30,10,0.08)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full bg-secondary px-3 py-0.5 text-xs font-extrabold uppercase tracking-wide text-text-dark">
          En direct
        </span>
        <h3 className="disp m-0 text-[24px] font-extrabold text-text-dark">
          Appel urgent aux bénévoles
        </h3>
      </div>
      <p className="mt-1 text-base text-text-body">
        Envoyez immédiatement une notification sur le téléphone des bénévoles pour demander qui est
        disponible sur un poste.
      </p>

      {/* One-click presets */}
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Modèles rapides">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => {
              setTitle(preset.title);
              setBody(preset.body);
            }}
            className={`inline-flex min-h-[40px] cursor-pointer items-center rounded-full border px-4 text-sm font-bold transition ${
              title === preset.title
                ? "border-primary bg-primary text-text-light"
                : "border-track bg-bg-surface text-text-dark hover:border-primary"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form action={formAction} className="mt-4 space-y-4">
        <div>
          <label htmlFor="urgent_call_title" className="mb-1 block text-base font-bold text-text-dark">
            Titre de l&apos;alerte
          </label>
          <input
            id="urgent_call_title"
            name="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-h-[46px] w-full rounded-[12px] border border-track bg-bg-main px-4 text-base text-text-dark focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="urgent_call_body" className="mb-1 block text-base font-bold text-text-dark">
            Message envoyé aux bénévoles
          </label>
          <textarea
            id="urgent_call_body"
            name="body"
            rows={2}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-[12px] border border-track bg-bg-main px-4 py-3 text-base text-text-dark focus:border-primary focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Envoi en cours..." : "Envoyer la notification aux bénévoles"}
          </Button>
          {state.status === "success" && (
            <span role="status" className="text-base font-extrabold text-maquis">
              ✓ Notification envoyée aux bénévoles !
            </span>
          )}
          {state.status === "error" && (
            <span role="alert" className="text-base font-bold text-terra">
              Impossible d&apos;envoyer l&apos;appel. Vérifiez le titre et le message.
            </span>
          )}
        </div>
      </form>

      {/* Live volunteer responses */}
      {volunteerCalls.length > 0 && (
        <div className="mt-6 border-t border-track pt-5">
          <h4 className="m-0 text-base font-extrabold text-text-dark">
            Réponses des bénévoles en direct
          </h4>
          <ul className="mt-3 space-y-3">
            {volunteerCalls.slice(0, 3).map((call) => {
              const stats = responsesById[call.id];
              const available = stats?.responses.filter((r) => r.status === "available") ?? [];
              const unavailableCount = stats?.unavailable_count ?? 0;
              return (
                <li
                  key={call.id}
                  className="rounded-[14px] border border-track bg-bg-surface px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-text-dark">{call.title}</span>
                    <div className="flex flex-wrap gap-2 text-xs font-extrabold">
                      <span className="rounded-full bg-maquis-soft px-3 py-1 text-maquis">
                        ✓ {available.length} disponible{available.length > 1 ? "s" : ""}
                      </span>
                      {unavailableCount > 0 && (
                        <span className="rounded-full bg-terra-soft px-3 py-1 text-terra">
                          ✕ {unavailableCount} indisponible{unavailableCount > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                  </div>
                  {available.length > 0 ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {available.map((person) => (
                        <li
                          key={person.user_id}
                          className="inline-flex items-center gap-2 rounded-full border border-maquis/30 bg-bg-main px-3 py-1 text-sm font-bold text-text-dark"
                        >
                          <span>{person.full_name}</span>
                          {person.phone && (
                            <a href={`tel:${person.phone}`} className="text-primary underline">
                              {person.phone}
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-sm text-text-body">
                      En attente des réponses des bénévoles...
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
