/** Outcome of a form submission, sent back to the form by a server action. */
export type ActionState =
  | { status: "idle" }
  | { status: "success"; message?: string }
  | { status: "error"; code: string; fields: Record<string, string> };

export const idle: ActionState = { status: "idle" };
export const success: ActionState = { status: "success" };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** Turn an API error into a code per field (validation) or a single code (business rule). */
export function toErrorState(status: number, body: unknown): ActionState {
  if (status === 429) return { status: "error", code: "too_many_requests", fields: {} };
  const detail = isRecord(body) ? body.detail : undefined;
  if (Array.isArray(detail)) {
    const fields: Record<string, string> = {};
    for (const issue of detail.filter(isRecord)) {
      // loc is [source, field, ...nested positions]: errors are shown on the top-level field.
      const field = String((Array.isArray(issue.loc) ? issue.loc[1] : undefined) ?? "form");
      fields[field] ??= typeof issue.type === "string" ? issue.type : "invalid";
    }
    return { status: "error", code: "invalid", fields };
  }
  if (typeof detail === "string") return { status: "error", code: detail, fields: {} };
  return { status: "error", code: "server_error", fields: {} };
}

export function errorState(code: string, fields: Record<string, string> = {}): ActionState {
  return { status: "error", code, fields };
}
