"use client";

import { useState } from "react";

import { Button, buttonClass } from "@/components/ui/button";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/**
 * Plain share links: no social network script is loaded, so nothing is sent to them
 * until the visitor chooses to share. Instagram has no share address: the phone's
 * share menu is used when there is one, otherwise the link is copied.
 */
export function ShareButtons({
  url,
  message,
  t,
  newTab,
}: {
  url: string;
  message: string;
  t: Dictionary["share"];
  newTab: string;
}) {
  const [status, setStatus] = useState("");
  const text = encodeURIComponent(message);
  const link = encodeURIComponent(url);
  const networks = [
    { label: t.x, href: `https://x.com/intent/post?text=${text}&url=${link}` },
    { label: t.facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${link}` },
    { label: t.whatsapp, href: `https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}` },
  ];

  async function copy(done: string) {
    await navigator.clipboard.writeText(url);
    setStatus(done);
  }

  async function shareOnInstagram() {
    if (!navigator.share) return copy(t.instagramCopied);
    try {
      await navigator.share({ title: message, url });
    } catch (error) {
      // Closing the share menu is a choice; any other refusal falls back to copying the link.
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copy(t.instagramCopied);
    }
  }

  return (
    <div>
      <ul className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
        {networks.map((network) => (
          <li key={network.label}>
            <a href={network.href} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
              {network.label}
              <span className="sr-only"> {newTab}</span>
            </a>
          </li>
        ))}
        <li>
          <Button type="button" variant="secondary" onClick={shareOnInstagram}>
            {t.instagram}
          </Button>
        </li>
        <li>
          <Button type="button" variant="secondary" onClick={() => copy(t.copied)}>
            {t.copyLink}
          </Button>
        </li>
      </ul>
      <p role="status" className="mt-4 text-lg font-semibold">
        {status}
      </p>
    </div>
  );
}
