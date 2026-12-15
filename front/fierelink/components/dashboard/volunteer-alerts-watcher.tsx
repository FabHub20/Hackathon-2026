"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Locale } from "@/lib/i18n/config";
import { localized } from "@/lib/i18n/format";

export type VolunteerAnnouncement = {
  id: string;
  fair_id: string;
  fair_name: Record<string, string>;
  organization_name: string;
  title: Record<string, string>;
  body: Record<string, string>;
  audience: "public" | "organizers";
  published_at: string;
  my_response: "available" | "unavailable" | null;
  available_count: number;
  unavailable_count: number;
};

async function triggerBrowserNotification(title: string, body: string, url: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && "showNotification" in reg) {
        await reg.showNotification(title, {
          body,
          icon: "/icon-192x192.png",
          badge: "/icon-192x192.png",
          tag: `fierelink-alert-${title}`,
          data: { url },
        });
        return;
      }
    }
  } catch {
    // Fall back to direct Notification constructor if SW is unavailable (e.g. dev mode).
  }
  try {
    const n = new Notification(title, { body, icon: "/icon-192x192.png" });
    n.onclick = () => {
      window.focus();
      window.location.href = url;
    };
  } catch {
    // Ignore if browser blocks background Notification constructor.
  }
}

function isRecent(iso: string): boolean {
  const ageMs = Date.now() - Date.parse(iso);
  return Number.isFinite(ageMs) && ageMs < 24 * 60 * 60 * 1000;
}

/**
 * Polls published organizer calls for the logged-in user, fires a native PWA/browser
 * push notification when a new call arrives, and renders an accessible banner where
 * the volunteer can reply "Disponible" / "Pas disponible" in one tap.
 */
export function VolunteerAlertsWatcher({ locale }: { locale: Locale }) {
  const [announcements, setAnnouncements] = useState<VolunteerAnnouncement[]>([]);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const seenIdsRef = useRef<Set<string> | null>(null);

  const fetchAnnouncements = useCallback(async () => {
    try {
      const res = await fetch("/api/me/announcements", { cache: "no-store" });
      if (!res.ok) return;
      const items = (await res.json()) as VolunteerAnnouncement[];
      const volunteerCalls = items.filter((item) => item.audience === "organizers");

      if (seenIdsRef.current === null) {
        seenIdsRef.current = new Set(volunteerCalls.map((item) => item.id));
      } else {
        for (const item of volunteerCalls) {
          if (!seenIdsRef.current.has(item.id)) {
            seenIdsRef.current.add(item.id);
            const title = localized(item.title, locale);
            const body = `${localized(item.body, locale)} — ${localized(item.fair_name, locale)}`;
            void triggerBrowserNotification(title, body, `/${locale}/dashboard/my-shifts`);
          }
        }
      }
      setAnnouncements(volunteerCalls);
    } catch {
      // Transient offline / network errors are ignored; next poll retries.
    }
  }, [locale]);

  useEffect(() => {
    const init = window.setTimeout(() => {
      if (typeof window !== "undefined" && "Notification" in window) {
        setPermission(Notification.permission);
      }
      void fetchAnnouncements();
    }, 0);
    const timer = window.setInterval(() => {
      void fetchAnnouncements();
    }, 3000);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(timer);
    };
  }, [fetchAnnouncements]);

  async function requestNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      void triggerBrowserNotification(
        "FiereLink — Notifications activées",
        "Vous recevrez les appels urgents des organisateurs en direct.",
        `/${locale}/dashboard/my-shifts`,
      );
    }
  }

  async function respond(id: string, status: "available" | "unavailable") {
    setBusyId(id);
    try {
      const res = await fetch(`/api/me/announcements/${encodeURIComponent(id)}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) return;
      const updated = (await res.json()) as VolunteerAnnouncement;
      setAnnouncements((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } finally {
      setBusyId(null);
    }
  }

  const activeAlerts = announcements.filter(
    (item) => isRecent(item.published_at) && !dismissedIds.has(item.id),
  );

  return (
    <div className="mb-5 space-y-3 print:hidden">
      {/* Compact push permission prompt bar */}
      {permission === "default" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-secondary bg-bg-main px-4 py-3 shadow-sm">
          <p className="m-0 text-sm font-semibold text-text-dark">
            Activez les notifications pour recevoir les appels bénévoles en direct pendant la foire.
          </p>
          <button
            type="button"
            onClick={() => void requestNotifications()}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-4 py-2 text-sm font-bold text-text-light hover:bg-primary-hover"
          >
            Activer les notifications
          </button>
        </div>
      )}

      {/* Live urgent volunteer calls */}
      {activeAlerts.map((alert) => {
        const title = localized(alert.title, locale);
        const body = localized(alert.body, locale);
        const fairName = localized(alert.fair_name, locale);
        const isBusy = busyId === alert.id;
        return (
          <section
            key={alert.id}
            role="alert"
            aria-live="assertive"
            className="rounded-[20px] border-2 border-primary bg-bg-main p-5 shadow-[0_10px_28px_rgba(90,51,120,0.16)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-secondary px-3 py-0.5 text-xs font-extrabold uppercase tracking-wide text-text-dark">
                    Appel bénévoles en direct
                  </span>
                  <span className="text-sm font-bold text-primary">{fairName}</span>
                </div>
                <h2 className="disp m-0 text-[22px] font-extrabold text-text-dark">{title}</h2>
                <p className="m-0 whitespace-pre-line text-base font-medium text-text-body">{body}</p>
              </div>
              {alert.my_response !== null && (
                <button
                  type="button"
                  onClick={() => setDismissedIds((prev) => new Set(prev).add(alert.id))}
                  className="inline-flex min-h-[36px] cursor-pointer items-center rounded-full border border-track px-3 text-xs font-bold text-text-body hover:border-primary"
                >
                  Fermer ✕
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void respond(alert.id, "available")}
                className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-[12px] px-5 py-2.5 text-base font-extrabold transition ${
                  alert.my_response === "available"
                    ? "bg-maquis text-text-light ring-2 ring-maquis ring-offset-2"
                    : "bg-primary text-text-light hover:bg-primary-hover"
                }`}
              >
                ✓ Je suis disponible
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void respond(alert.id, "unavailable")}
                className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-[12px] border-2 px-5 py-2.5 text-base font-bold transition ${
                  alert.my_response === "unavailable"
                    ? "border-terra bg-terra-soft text-terra"
                    : "border-track bg-bg-main text-text-dark hover:border-primary"
                }`}
              >
                ✕ Pas disponible
              </button>
              {alert.my_response === "available" && (
                <span className="text-sm font-extrabold text-maquis">
                  Merci ! Votre disponibilité a été transmise à l&apos;organisateur ({alert.available_count} dispo).
                </span>
              )}
              {alert.my_response === "unavailable" && (
                <span className="text-sm font-bold text-text-body">
                  Réponse enregistrée : indisponible pour cet appel.
                </span>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
