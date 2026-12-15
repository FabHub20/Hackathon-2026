import type { ReactNode } from "react";

/** Label and value pairs, such as where a file stands or how to reach someone. */
export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-4 text-lg sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-[16px] border border-track bg-bg-surface p-4">
          <dt className="text-base font-bold text-text-body">{label}</dt>
          <dd className="mt-1 break-words font-semibold text-text-dark">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
