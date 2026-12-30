export const plans = {
  base: { name: "Base", amount: 9900 },
  full: { name: "Full", amount: 49900 },
} as const;

export type Tier = keyof typeof plans;

export function isTier(value: unknown): value is Tier {
  return value === "base" || value === "full";
}

export function formatAmount(amount: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(amount);
}
