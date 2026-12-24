import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { fieldClasses } from "./field-styles";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(fieldClasses, "file:inline-flex file:h-6 file:rounded file:border-0 file:bg-muted file:px-2 file:text-sm file:font-medium file:text-foreground", className)}
      {...props}
    />
  );
}
