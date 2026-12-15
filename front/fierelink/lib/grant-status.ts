import type { BadgeTone } from "@/components/dashboard/shell";
import type { Schemas } from "@/lib/api/types";

export const applicationTone: Record<Schemas["GrantApplicationStatus"], BadgeTone> = {
  to_prepare: "neutral",
  in_progress: "primary",
  submitted: "primary",
  granted: "success",
  partially_granted: "success",
  rejected: "danger",
  report_due: "warning",
  closed: "neutral",
};
