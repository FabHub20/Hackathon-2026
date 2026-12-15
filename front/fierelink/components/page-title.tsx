import type { ReactNode } from "react";

/** `level` 2 for pages inside a fair, whose name is already the page's h1. */
export function PageTitle({
  children,
  intro,
  level = 1,
}: {
  children: ReactNode;
  intro?: ReactNode;
  level?: 1 | 2;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="mb-8 border-b border-track pb-4">
      <Heading className="disp text-3xl font-extrabold text-text-dark sm:text-4xl">
        {children}
      </Heading>
      {intro && <p className="mt-2.5 text-lg text-text-body">{intro}</p>}
    </div>
  );
}

/** `level` 3 for sections under a page title that is itself an h2. */
export function SectionTitle({ id, level = 2, children }: { id: string; level?: 2 | 3; children: ReactNode }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <Heading id={id} className="disp mb-2 text-2xl font-extrabold text-text-dark">
      {children}
    </Heading>
  );
}
