export function quotaUnit(count: number) {
  return count === 1 ? "hora" : "horas";
}

export function hourCount(count: number) {
  return `${count} ${quotaUnit(count)}`;
}

export function availableQuota(count: number) {
  return `${hourCount(count)} ${count === 1 ? "disponible" : "disponibles"}`;
}

export function hourlyRate(rate: number) {
  return `${hourCount(rate)} del plan por hora reservada`;
}
