import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { fieldClasses } from "./field-styles";

export function NativeSelect({ className, ...props }: Omit<ComponentProps<"select">, "multiple" | "size">) {
  return (
    <span className="relative block min-w-0">
      <select
        data-slot="native-select"
        className={cn(fieldClasses, "block appearance-none truncate pr-9 forced-colors:appearance-auto", className)}
        {...props}
      />
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground forced-colors:hidden" />
    </span>
  );
}
