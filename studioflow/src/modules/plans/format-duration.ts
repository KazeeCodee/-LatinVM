export function formatDuration(type: "weekly" | "monthly" | "custom", amount: number) {
  const units = {
    weekly: ["semana", "semanas"],
    monthly: ["mes", "meses"],
    custom: ["día", "días"],
  };
  return amount + " " + units[type][amount === 1 ? 0 : 1];
}
