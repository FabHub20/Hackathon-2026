"use client";

import { useEffect, useRef } from "react";

/** `target` is the id of the field to jump to, when it differs from the field name. */
export type FieldError = { field: string; target?: string; label?: string; message: string };

/** Lists what went wrong and takes the focus, so nobody misses it after sending a form. */
export function ErrorSummary({
  title,
  message,
  fieldErrors,
}: {
  title: string;
  message: string;
  fieldErrors: FieldError[];
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.focus();
  }, [message, fieldErrors]);

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alert"
      className="rounded-xl border-2 border-danger bg-danger-light p-5 text-lg text-text-dark"
    >
      {fieldErrors.length > 0 ? (
        <>
          <p className="font-bold">{title}</p>
          <ul className="mt-2 list-disc space-y-2 pl-6">
            {fieldErrors.map(({ field, target, label, message: text }) =>
              label ? (
                <li key={field}>
                  <a href={`#${target ?? field}`} className="underline">
                    <span className="font-semibold">{label}</span>
                    <br />
                    {text}
                  </a>
                </li>
              ) : (
                <li key={field}>{text}</li>
              ),
            )}
          </ul>
        </>
      ) : (
        <p className="font-bold">{message}</p>
      )}
    </div>
  );
}
