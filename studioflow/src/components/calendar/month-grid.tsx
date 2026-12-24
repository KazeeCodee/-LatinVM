import type { ReactNode } from "react";
import { monthWindow, weekdays } from "@/lib/calendar";
import { cn } from "@/lib/utils";

type DayCell = { label: string; content: ReactNode; className?: string };

export function MonthGrid({ month, today, renderDay, onSelect }: {
  month: ReturnType<typeof monthWindow>;
  today: string;
  renderDay: (day: string) => DayCell;
  onSelect: (day: string) => void;
}) {
  return (
    <div>
      <div className="grid grid-cols-7 pb-2 text-center text-xs font-medium text-muted-foreground">
        {weekdays.map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1 @lg:gap-1.5">
        {Array.from({ length: month.count }, (_, i) => {
          const day = month.month + "-" + String(i + 1).padStart(2, "0");
          const cell = renderDay(day);
          return (
            <button type="button" key={day} style={i === 0 ? { gridColumnStart: month.offset + 1 } : undefined}
              aria-current={day === today ? "date" : undefined}
              aria-label={cell.label} title={cell.label}
              onKeyDown={(event) => {
                const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 };
                if (!step[event.key]) return;
                event.preventDefault();
                const buttons = event.currentTarget.parentElement?.querySelectorAll("button");
                buttons?.[i + step[event.key]]?.focus();
              }}
              onClick={() => onSelect(day)}
              className={cn("group relative flex min-h-14 min-w-0 cursor-pointer flex-col items-center gap-1 rounded-lg border p-1 text-xs transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary @lg:min-h-20 @lg:items-start @lg:p-2",
                (month.offset + i) % 7 >= 5 ? "bg-muted/40" : "bg-background",
                cell.className, day === today && "ring-2 ring-primary ring-inset")}>
              <span className="font-semibold tabular-nums">{i + 1}</span>
              {cell.content}
            </button>
          );
        })}
      </div>
    </div>
  );
}
