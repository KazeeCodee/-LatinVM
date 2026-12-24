export function quotaUnit(count: number) {
  return count === 1 ? "cupo" : "cupos";
}

export function availableQuota(count: number) {
  return count + (count === 1 ? " cupo disponible" : " cupos disponibles");
}
