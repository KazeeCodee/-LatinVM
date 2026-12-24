// Shared by text fields, native selects and textareas, including date and time controls.
export const fieldClasses = [
  "h-10 w-full min-w-0 rounded-lg border border-input bg-field px-3 py-1 text-base font-normal text-foreground shadow-xs sm:text-sm",
  "placeholder:text-muted-foreground outline-none transition-colors motion-reduce:transition-none",
  "enabled:hover:border-ring focus:border-ring focus:bg-card focus:ring-3 focus:ring-ring/20",
  "disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground",
  "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
].join(" ");
