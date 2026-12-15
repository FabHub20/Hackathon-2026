import type { Option } from "@/components/ui/fields";
import type { Schemas } from "@/lib/api/types";

/** One question, already translated by the server. */
export type SurveyStep = {
  id: string;
  type: Schemas["QuestionType"];
  label: string;
  help: string;
  required: boolean;
  options: Option[];
};

/** Raw values per question id: chosen option ids, or the typed text as a single value. */
export type Answers = Record<string, string[]>;

export const TEXT_MAX_LENGTH = 300;

const NUMBER = /^-?\d+([.,]\d+)?$/;

const filled = (values: string[] | undefined) => (values ?? []).map((value) => value.trim()).filter(Boolean);

export function isAnswered(values: string[] | undefined): boolean {
  return filled(values).length > 0;
}

/** Error code to show before moving on; the API checks everything again. */
export function answerError(step: SurveyStep, values: string[] | undefined): string | undefined {
  const [first] = filled(values);
  if (first === undefined) return step.required ? "missing" : undefined;
  if (step.type === "number" && !NUMBER.test(first)) return "number_expected";
  return undefined;
}

/** Answers in the API's shape; skipped questions are left out. */
export function toPayload(steps: SurveyStep[], answers: Answers): Schemas["SurveyAnswerInput"][] {
  return steps.flatMap((step): Schemas["SurveyAnswerInput"][] => {
    const values = filled(answers[step.id]);
    if (values.length === 0) return [];
    if (step.type === "single_choice" || step.type === "multiple_choice") {
      return [{ question_id: step.id, option_ids: values }];
    }
    if (step.type === "short_text") return [{ question_id: step.id, value_text: values[0] }];
    return [{ question_id: step.id, value_number: values[0].replace(",", ".") }];
  });
}
