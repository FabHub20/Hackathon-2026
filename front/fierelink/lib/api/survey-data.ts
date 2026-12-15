import "server-only";

import type { Locale } from "@/lib/i18n/config";
import { expectData } from "@/lib/session";

import { api } from "./client";
import { allPages } from "./pages";

type Headers = { Authorization: string };

/** Questions of a survey or of a template, each with its proposed answers, in display order. */
export async function questionsWithOptions(
  owner: { kind: "survey" | "template"; id: string },
  headers: Headers,
  locale: Locale,
) {
  const params = (limit: number, offset: number) => ({
    path: { parent_id: owner.id },
    query: { limit, offset },
  });
  const questions = await allPages(async (limit, offset) =>
    expectData(
      owner.kind === "survey"
        ? await api.GET("/api/v1/surveys/{parent_id}/survey-questions", { headers, params: params(limit, offset) })
        : await api.GET("/api/v1/survey-templates/{parent_id}/survey-questions", {
            headers,
            params: params(limit, offset),
          }),
      locale,
    ),
  );
  const withOptions = await Promise.all(
    questions.map(async (question) => ({
      ...question,
      options: (
        await allPages(async (limit, offset) =>
          expectData(
            await api.GET("/api/v1/survey-questions/{parent_id}/survey-question-options", {
              headers,
              params: { path: { parent_id: question.id }, query: { limit, offset } },
            }),
            locale,
          ),
        )
      ).sort((a, b) => a.position - b.position),
    })),
  );
  return withOptions.sort((a, b) => a.position - b.position);
}
