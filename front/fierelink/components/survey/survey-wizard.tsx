"use client";

import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";

import { SuccessPanel } from "@/components/forms/success-panel";
import { Button } from "@/components/ui/button";
import { Honeypot } from "@/components/ui/fields";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";
import { enqueue } from "@/lib/survey-queue";
import { useBrowserValue } from "@/lib/use-browser-value";

import { type Answers, type SurveyStep, answerError, isAnswered, toPayload } from "./answers";
import { OfflineQueue } from "./offline-queue";
import { QuestionInput } from "./question-input";

/**
 * One question per screen, with large controls; every question can be skipped unless the
 * organizers made it required. A marker in the browser (no personal data) avoids answering twice.
 */
export function SurveyWizard({
  slug,
  steps,
  sharedDevice,
  send,
  t,
  common,
  errors,
}: {
  slug: string;
  steps: SurveyStep[];
  /** A volunteer's tablet: answers follow one another, so no "already answered" marker. */
  sharedDevice: boolean;
  send: (answers: Schemas["SurveyAnswerInput"][], faxNumber: string) => Promise<ActionState>;
  t: Dictionary["survey"];
  common: Dictionary["common"];
  errors: Record<string, string>;
}) {
  const doneKey = `fierelink:survey:${slug}`;
  const answeredHere = useBrowserValue(
    () => !sharedDevice && localStorage.getItem(doneKey) !== null,
  );
  const [again, setAgain] = useState(false);
  const [sent, setSent] = useState(false);
  // The answer is kept on this tablet and will be sent when the network is back.
  const [savedOffline, setSavedOffline] = useState(false);
  const [index, setIndex] = useState(-1);
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (index >= 0) heading.current?.focus();
  }, [index]);

  function restart() {
    setAnswers({});
    setError(undefined);
    setIndex(-1);
    setSent(false);
    setSavedOffline(false);
    setAgain(true);
  }

  const queue = sharedDevice ? <OfflineQueue slug={slug} send={send} t={t} /> : null;

  if (answeredHere === null) return <p className="text-lg">{common.loading}</p>;
  if (sent) {
    return (
      <>
        {queue}
        <SuccessPanel title={t.thanksTitle} text={savedOffline ? t.savedOfflineText : t.thanksText}>
          <Button type="button" variant="secondary" onClick={restart}>
            {t.again}
          </Button>
        </SuccessPanel>
      </>
    );
  }
  if (answeredHere && !again) {
    return (
      <SuccessPanel title={t.alreadyTitle} text={t.alreadyText}>
        <Button type="button" variant="secondary" onClick={restart}>
          {t.again}
        </Button>
      </SuccessPanel>
    );
  }
  if (index < 0) {
    return (
      <div className="space-y-6">
        {queue}
        <p className="text-xl">{t.intro}</p>
        <Button type="button" onClick={() => setIndex(0)}>
          {t.start}
        </Button>
      </div>
    );
  }

  const step = steps[index];
  const last = index === steps.length - 1;
  const values = answers[step.id] ?? [];
  const headingId = `question-${step.id}`;
  const describedBy = [step.help && `${step.id}-help`, error && `${step.id}-error`].filter(Boolean).join(" ");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = answerError(step, values);
    setError(problem);
    if (problem) return;
    if (!last) {
      setIndex(index + 1);
      return;
    }
    const faxNumber = String(new FormData(event.currentTarget).get("fax_number") ?? "");
    const payload = toPayload(steps, answers);
    // On the tablet, a lost connection never loses an answer: it waits in the browser.
    const keepOffline = () => {
      if (!enqueue(slug, payload)) return false;
      setSavedOffline(true);
      setSent(true);
      return true;
    };
    if (sharedDevice && !faxNumber && !navigator.onLine && keepOffline()) return;
    startTransition(async () => {
      let result: ActionState;
      try {
        result = await send(payload, faxNumber);
      } catch {
        result = { status: "error", code: "network_error", fields: {} };
      }
      if (sharedDevice && !faxNumber && result.status === "error" && result.code === "network_error" && keepOffline()) {
        return;
      }
      if (result.status === "success") {
        if (!sharedDevice) localStorage.setItem(doneKey, new Date().toISOString().slice(0, 10));
        setSent(true);
        return;
      }
      if (result.status !== "error") return;
      // Point at the question the API refused, if it named one.
      const [field, code] = Object.entries(result.fields)[0] ?? [];
      const refused = steps.findIndex((candidate) => field === `answers.${candidate.id}`);
      if (refused >= 0) setIndex(refused);
      setError(code ?? result.code);
    });
  }

  function previous() {
    setError(undefined);
    setIndex(index - 1);
  }

  const nextLabel = isAnswered(values) || step.required ? t.next : t.skip;
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <p className="text-lg font-semibold">{fill(t.progress, { current: index + 1, total: steps.length })}</p>
      <div className="h-3 w-full rounded-full bg-secondary-light" aria-hidden="true">
        <div
          className="h-3 rounded-full bg-primary"
          style={{ width: `${((index + 1) / steps.length) * 100}%` }}
        />
      </div>
      <h2 id={headingId} ref={heading} tabIndex={-1} className="text-2xl font-bold text-text-dark">
        {step.label}
        {!step.required && <span className="font-normal"> ({common.optional})</span>}
      </h2>
      {step.help && (
        <p id={`${step.id}-help`} className="text-lg">
          {step.help}
        </p>
      )}
      {error && (
        <p id={`${step.id}-error`} role="alert" className="text-lg font-semibold text-danger">
          {errors[error] ?? errors.invalid}
        </p>
      )}
      <QuestionInput
        key={step.id}
        step={step}
        values={values}
        onChange={(next) => setAnswers({ ...answers, [step.id]: next })}
        labelledBy={headingId}
        describedBy={describedBy || undefined}
        invalid={Boolean(error)}
        scale={{ low: t.scaleLow, high: t.scaleHigh }}
        textHint={t.textHint}
      />
      {last && <Honeypot label={common.honeypot} />}
      <div className="flex flex-wrap gap-4 pt-2">
        {index > 0 && (
          <Button type="button" variant="secondary" onClick={previous}>
            {t.previous}
          </Button>
        )}
        <SubmitButton pending={pending} pendingLabel={common.sending}>
          {last ? t.send : nextLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
