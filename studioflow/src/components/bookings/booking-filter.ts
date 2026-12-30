import { canManageDeliveries, type DeliveryFilter } from "@/modules/deliveries/domain";

export function bookingFilter(role: string, value?: string | string[] | null): DeliveryFilter {
  if (value === "recordings" && role === "member") return value;
  if (canManageDeliveries(role) && (value === "requests" || value === "recordings" || value === "expired")) return value;
  return "all";
}
