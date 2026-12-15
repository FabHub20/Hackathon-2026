import type { ReactNode } from "react";

export type Column<T> = {
  key: string;
  header: string;
  /** First column renders as a row header for screen-reader navigation. */
  isRowHeader?: boolean;
  cell: (row: T) => ReactNode;
};

/**
 * Senior-friendly responsive data display:
 * - On mobile (< md): large, breathable stacked cards (no cramped horizontal scrolling).
 * - On desktop (>= md): crisp editorial table with keyboard-accessible scroll fallback.
 */
export function DataTable<T>({
  id,
  caption,
  columns,
  rows,
  rowKey,
  minWidth = "min-w-[44rem]",
}: {
  id: string;
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  minWidth?: string;
}) {
  const primaryCol = columns.find((c) => c.isRowHeader) ?? columns[0];
  const secondaryCols = columns.filter((c) => c !== primaryCol);

  return (
    <>
      {/* Mobile large-card view (< md) */}
      <ul aria-label={caption} className="space-y-4 md:hidden">
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className="rounded-[20px] border border-track bg-bg-main p-5 shadow-[0_4px_14px_rgba(60,30,10,0.05)]"
          >
            {primaryCol && (
              <div className="border-b border-track pb-3 text-xl font-extrabold text-text-dark">
                {primaryCol.cell(row)}
              </div>
            )}
            <dl className="mt-3 space-y-2.5 text-lg">
              {secondaryCols.map((column) => {
                const value = column.cell(row);
                if (value === null || value === undefined || value === "") return null;
                return (
                  <div key={column.key} className="flex flex-wrap items-baseline justify-between gap-2">
                    <dt className="text-base font-bold text-text-body">{column.header}</dt>
                    <dd className="min-w-0 font-semibold text-text-dark [overflow-wrap:anywhere]">{value}</dd>
                  </div>
                );
              })}
            </dl>
          </li>
        ))}
      </ul>

      {/* Desktop warm editorial table (>= md) */}
      <div
        role="region"
        aria-labelledby={`${id}-caption`}
        tabIndex={0}
        className="hidden overflow-x-auto rounded-[20px] border border-track bg-bg-main shadow-[0_6px_20px_rgba(60,30,10,0.06)] md:block"
      >
        <table className={`w-full ${minWidth} border-collapse text-left text-base`}>
          <caption id={`${id}-caption`} className="sr-only">
            {caption}
          </caption>
          <thead>
            <tr className="border-b border-track bg-bg-surface">
              {columns.map((column) => (
                <th key={column.key} scope="col" className="p-4 text-sm font-extrabold uppercase tracking-wide text-primary">
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="border-b border-track last:border-b-0 hover:bg-bg-surface/70"
              >
                {columns.map((column) =>
                  column.isRowHeader ? (
                    <th key={column.key} scope="row" className="p-4 font-bold text-text-dark">
                      {column.cell(row)}
                    </th>
                  ) : (
                    <td key={column.key} className="p-4 align-top">
                      {column.cell(row)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
