import type { BadgeTone } from "@/components/dashboard/shell";
import type { Schemas } from "@/lib/api/types";

export const orderTone: Record<Schemas["OrderStatus"], BadgeTone> = {
  to_order: "warning",
  ordered: "primary",
  confirmed: "primary",
  delivered: "success",
  returned: "neutral",
  cancelled: "danger",
};
