"use server";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { toApiLocale } from "@/lib/i18n/config";
import { surveyChannels } from "@/lib/enums";

export async function sendSurvey(
  slug: string,
  locale: string,
  channel: string,
  answers: Schemas["SurveyAnswerInput"][],
  faxNumber: string,
): Promise<ActionState> {
  // Arguments come from the browser: check their shape, the API checks their content.
  if (!Array.isArray(answers) || typeof faxNumber !== "string") return errorState("invalid");
  const { error, response } = await api.POST("/api/v1/public/surveys/{slug}/responses", {
    params: { path: { slug } },
    body: {
      locale: toApiLocale(locale),
      channel: surveyChannels.find((known) => known === channel) ?? "link",
      answers,
      fax_number: faxNumber,
    },
  });
  return response.ok ? success : toErrorState(response.status, error);
}
