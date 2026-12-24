"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const subscribe = () => () => {};

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  const label = mounted ? "Cambiar a modo " + (dark ? "claro" : "oscuro") : "Cambiar tema";

  return (
    <button type="button" aria-label={label} title={label} disabled={!mounted}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={cn("group inline-flex h-10 shrink-0 items-center rounded-full focus-visible:outline-2 focus-visible:outline-ring", className)}>
      <span className="relative flex h-8 w-16 items-center justify-around rounded-full border bg-muted text-muted-foreground transition-colors group-hover:border-primary/50">
        <span aria-hidden className="absolute left-0.5 size-[26px] rounded-full bg-card shadow-sm ring-1 ring-border/65 motion-safe:transition-transform dark:translate-x-8" />
        <Sun className="relative size-4 text-primary dark:text-muted-foreground" aria-hidden />
        <Moon className="relative size-4 dark:text-primary" aria-hidden />
      </span>
    </button>
  );
}
