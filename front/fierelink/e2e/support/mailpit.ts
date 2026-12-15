import { expect } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";

type Summary = { ID: string; To: { Address: string }[]; Created: string };

/** Waits for the e-mail sent to `to`, then returns the personal link it carries. */
export async function linkFromEmail(to: string): Promise<string> {
  let link = "";
  await expect
    .poll(
      async () => {
        const search = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
        if (!search.ok) return "";
        const { messages } = (await search.json()) as { messages: Summary[] };
        if (messages.length === 0) return "";
        const message = await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`);
        const { Text } = (await message.json()) as { Text: string };
        link = Text.match(/https?:\/\/\S+#token=[\w-]+/)?.[0] ?? "";
        return link;
      },
      { message: `no e-mail with a personal link reached ${to}`, timeout: 30_000 },
    )
    .not.toBe("");
  return link;
}

/** The link points at the URL the API was configured with; keep the path and token only. */
export function onBaseUrl(link: string): string {
  const url = new URL(link);
  return `${url.pathname}${url.hash}`;
}
