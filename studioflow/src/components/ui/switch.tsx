import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// Keep native checked, name and value semantics for server actions and fieldsets.
export function Switch({ className, ...props }: Omit<ComponentProps<"input">, "type" | "role">) {
  return (
    <input type="checkbox" role="switch" data-slot="switch"
      className={cn(
        "relative h-6 w-11 shrink-0 appearance-none rounded-full border border-transparent bg-input shadow-inner",
        "after:absolute after:top-0.5 after:left-0.5 after:size-[18px] after:rounded-full after:bg-card after:shadow-sm after:content-['']",
        "checked:bg-primary checked:after:translate-x-5 checked:after:bg-primary-foreground",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-55",
        "motion-safe:transition-colors motion-safe:after:transition-transform forced-colors:appearance-auto forced-colors:after:hidden",
        className,
      )}
      {...props}
    />
  );
}
