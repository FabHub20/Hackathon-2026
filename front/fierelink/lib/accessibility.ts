/**
 * Result of the latest RGAA 4.1.2 audit, shown in the footer mention and on the accessibility statement.
 * Update these figures after each new audit: the mention must match the audit, never an estimate.
 * Criterion-by-criterion grid: doc/audit-rgaa-2026-12-11.md.
 */
export const ACCESSIBILITY_AUDIT = {
  /** "full" ≥ 100 %, "partial" ≥ 50 %, "none" below 50 % or no audit (RGAA wording). */
  status: "partial" as "full" | "partial" | "none",
  /** Percentage of applicable RGAA criteria met, rounded down. */
  rate: 98,
  criteriaMet: 73,
  criteriaApplicable: 74,
  /** Number of pages tested. */
  pagesTested: 142,
  /** ISO date of the audit. */
  date: "2026-12-11",
};
