import "server-only";

import { refresh } from "next/cache";

import { type ActionState, errorState, success, toErrorState } from "./api/errors";
import { authHeaders } from "./session";

type AuthHeaders = { Authorization: string };

/**
 * Run an organizer API call from a server action: the session headers, the error state the
 * forms display, and a refresh of the page once the change is saved.
 */
export async function organizerCall(
  call: (headers: AuthHeaders) => Promise<{ error?: unknown; response: Response }>,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await call(headers);
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** Same, for multipart uploads sent with `sendForm`. */
export async function organizerUpload(
  send: (headers: AuthHeaders) => Promise<{ ok: boolean; status: number; json: unknown }>,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const sent = await send(headers);
  if (!sent.ok) return toErrorState(sent.status, sent.json);
  refresh();
  return success;
}
