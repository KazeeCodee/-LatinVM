export const weekdays = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

export function monthWindow(month: string) {
  const date = new Date(month + "-01T00:00:00Z");
  const offset = (date.getUTCDay() + 6) % 7;
  const label = date.toLocaleDateString("es-AR", { timeZone: "UTC", month: "long", year: "numeric" });
  const shift = (by: number) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + by, 1))
    .toISOString().slice(0, 7);
  const next = shift(1);
  return {
    month, offset, label, next, previous: shift(-1),
    start: month + "-01", end: next + "-01",
    count: new Date(Date.parse(next + "-01") - 86400000).getUTCDate(),
  };
}

export function weekWindow(day: string) {
  const monday = Date.parse(day) - ((new Date(day).getUTCDay() + 6) % 7) * 86400000;
  const date = (offset: number) => new Date(monday + offset * 86400000).toISOString().slice(0, 10);
  const display = (offset: number) => date(offset).split("-").reverse().join("/");
  return {
    start: date(0), end: date(7), previous: date(-7), dates: weekdays.map((_, i) => date(i)),
    label: display(0) + " – " + display(6),
  };
}

export function shiftDay(day: string, by: number) {
  return new Date(Date.parse(day) + by * 86400000).toISOString().slice(0, 10);
}
