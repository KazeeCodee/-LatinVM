import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

type StatCardTone =
  | "violet"
  | "cyan"
  | "emerald"
  | "amber"
  | "rose"
  | "blue"
  | "orange";

type StatCardSize = "default" | "hero";

const toneClasses: Record<
  StatCardTone,
  { icon: string }
> = {
  violet: {
    icon: "bg-primary/10 text-primary dark:bg-primary/20",
  },
  cyan: {
    icon: "bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-400",
  },
  emerald: {
    icon: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
  },
  amber: {
    icon: "bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
  },
  rose: {
    icon: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400",
  },
  blue: {
    icon: "bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400",
  },
  orange: {
    icon: "bg-orange-500/10 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400",
  },
};

type StatCardProps = {
  label: string;
  value: number | string;
  suffix?: string;
  icon: ComponentType<{ className?: string }>;
  tone?: StatCardTone;
  description?: string;
  size?: StatCardSize;
  breakdown?: ReactNode;
  className?: string;
};

export function StatCard({
  label,
  value,
  suffix = "",
  icon: Icon,
  tone = "violet",
  description,
  size = "default",
  breakdown,
  className,
}: StatCardProps) {
  const colors = toneClasses[tone];
  const displayValue = suffix ? `${value} ${suffix}` : String(value);
  const isHero = size === "hero";

  return (
    <div
      className={cn(
        "min-w-0 rounded-xl border bg-card",
        isHero ? "p-5" : "p-4",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p
            className={cn(
              "font-semibold uppercase text-muted-foreground",
              isHero
                ? "text-xs tracking-[0.18em]"
                : "text-[11px] tracking-[0.14em]",
            )}
          >
            {label}
          </p>
          <p
            className={cn(
              "font-bold tracking-tight tabular-nums text-foreground",
              isHero ? "text-4xl" : "text-xl wrap-anywhere",
            )}
          >
            {displayValue}
          </p>
          {description && (
            <p
              className={cn(
                "text-muted-foreground",
                isHero ? "text-sm" : "text-xs",
              )}
            >
              {description}
            </p>
          )}
        </div>

        <div
          className={cn(
            "flex shrink-0 items-center justify-center rounded-xl",
            colors.icon,
            isHero ? "size-10" : "size-8",
          )}
          aria-hidden="true"
        >
          <Icon className={isHero ? "h-6 w-6" : "h-5 w-5"} />
        </div>
      </div>

      {breakdown && (
        <div className="mt-5 border-t border-border/50 pt-4">{breakdown}</div>
      )}
    </div>
  );
}
