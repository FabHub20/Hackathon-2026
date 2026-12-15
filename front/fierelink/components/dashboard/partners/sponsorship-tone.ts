import type { BadgeTone } from "@/components/dashboard/shell";
import type { Schemas } from "@/lib/api/types";

export const sponsorshipTone: Record<Schemas["SponsorshipStatus"], BadgeTone> = {
  requested: "warning",
  quoted: "primary",
  accepted: "primary",
  paid: "success",
  displayed: "success",
  declined: "danger",
};
