import { fill } from "@/lib/i18n/format";

/**
 * Answers counted per option. The text carries every value, so the bars are decorative and
 * hidden from screen readers; one colour, as there is a single series.
 */
export function AnswerBars({
  rows,
  total,
  shareTemplate,
}: {
  rows: { key: string; label: string; count: number }[];
  /** Answers to the question: the 100 % of each bar. */
  total: number;
  /** Text with {count} and {percent} placeholders. */
  shareTemplate: string;
}) {
  return (
    <ul className="space-y-4">
      {rows.map((row) => {
        const percent = total > 0 ? Math.round((row.count / total) * 100) : 0;
        return (
          <li key={row.key}>
            <div className="flex flex-wrap justify-between gap-x-4 text-lg">
              <span>{row.label}</span>
              <span className="font-semibold text-text-dark">{fill(shareTemplate, { count: row.count, percent })}</span>
            </div>
            <div aria-hidden="true" className="mt-1 h-5">
              <div className="h-full rounded-r-[4px] bg-primary" style={{ width: `${percent}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
