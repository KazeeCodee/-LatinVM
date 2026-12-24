import { formatStudioDateTimeInputValue, getStudioMidnight, parseStudioDateTimeInput } from "@/lib/datetime";

// A month grid can start in the previous month and span six full weeks.
export function calendarRange(raw: unknown, now = new Date()) {
  let anchor = now;
  if (typeof raw === "string" && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(raw)) {
    try {
      anchor = parseStudioDateTimeInput(raw + "T00:00");
    } catch {
      // A malformed date in a bookmark falls back to the current day.
    }
  }

  const date = formatStudioDateTimeInputValue(anchor).slice(0, 10);
  const first = parseStudioDateTimeInput(date.slice(0, 7) + "-01T00:00");
  const from = getStudioMidnight(first, -7);
  const until = getStudioMidnight(first, 42);
  return {
    from,
    until,
    window: {
      date,
      start: formatStudioDateTimeInputValue(from).slice(0, 10),
      end: formatStudioDateTimeInputValue(until).slice(0, 10),
    },
  };
}
