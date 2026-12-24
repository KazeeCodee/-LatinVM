"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { initialFormActionState, type FormActionState } from "@/lib/form-action-state";
import { cn } from "@/lib/utils";

type ResourceFormProps = {
  create: (previous: FormActionState, data: FormData) => Promise<FormActionState>;
  update?: (data: FormData) => void | Promise<void>;
  submitLabel: string;
  className: string;
  children: ReactNode;
};

export function ResourceForm({ create, update, submitLabel, className, children }: ResourceFormProps) {
  const [state, submit, pending] = useActionState(async (previous: FormActionState, data: FormData) => {
    if (!update) return create(previous, data);
    await update(data);
    return initialFormActionState;
  }, initialFormActionState);

  return (
    <form action={submit} aria-busy={pending} onSubmit={(event) => {
      // React resets uncontrolled fields after a resolved action, even for validation errors.
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      startTransition(() => submit(data));
    }}>
      <fieldset disabled={pending} className={cn("min-w-0", className)}>{children}</fieldset>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t pt-4">
        {!pending && state.status === "error" && (
          <p role="alert" className="mr-auto min-w-0 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {state.message}
          </p>
        )}
        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
          {pending && <LoaderCircle aria-hidden className="motion-safe:animate-spin" />}
          {pending ? "Guardando..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
