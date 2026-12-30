const DAY = 24 * 60 * 60 * 1000;
export const DELIVERY_DAYS = 30;
export const WARNING_DAYS = 7;
export const RECOVERY_DAYS = 30;
export type DeliveryFilter = "all" | "recordings" | "expired" | "requests";
export type RecordingView = "publicar" | "publicadas" | "recuperables" | "pendientes" | "borradas";

export function recordingView(value: unknown): RecordingView {
  return value === "publicadas" || value === "pendientes" || value === "recuperables" || value === "borradas"
    ? value
    : "publicar";
}

export type DeliveryDates = {
  publishedAt: Date;
  expiresAt: Date;
  requestedAt: Date | null;
};

export type DeliverySummary = DeliveryDates & {
  state: "available" | "expiring" | "expired" | "requested" | "unavailable";
  daysLeft: number;
  recoveryUntil: Date;
};

export function canManageDeliveries(role: string) {
  return role === "admin" || role === "super_admin";
}

export function deliveryEligible(status: string, startsAt: Date, now = new Date()) {
  return (status === "confirmed" || status === "completed") && startsAt <= now;
}

export function deliverySummary(dates: DeliveryDates, now = new Date()): DeliverySummary {
  const { publishedAt, expiresAt, requestedAt } = dates;
  const remaining = expiresAt.getTime() - now.getTime();
  const recoveryUntil = new Date(expiresAt.getTime() + RECOVERY_DAYS * DAY);
  let state: DeliverySummary["state"];
  if (now < publishedAt || now >= recoveryUntil) state = "unavailable";
  else if (remaining <= 0) state = requestedAt ? "requested" : "expired";
  else state = remaining <= WARNING_DAYS * DAY ? "expiring" : "available";
  return {
    publishedAt,
    expiresAt,
    requestedAt,
    state,
    recoveryUntil,
    daysLeft: Math.max(0, Math.ceil(remaining / DAY)),
  };
}
