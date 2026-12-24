"use client";

import { useActionState, useState, startTransition, type ReactNode } from "react";
import { initialFormActionState, type FormActionState } from "@/lib/form-action-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";

type ActionFormProps = {
  action?: (data: FormData) => Promise<FormActionState | void> | void;
  children: ReactNode;
  className?: string;
  confirmation?: string;
  confirmLabel?: string;
};

export function ActionForm({ action, children, className, confirmation, confirmLabel }: ActionFormProps) {
  const [review, setReview] = useState<FormData>();
  const [state, submit, pending] = useActionState(
    async (_state: FormActionState, data: FormData) => (await action?.(data)) ?? initialFormActionState,
    initialFormActionState,
  );

  return (
    <form
      className="min-w-0"
      aria-busy={pending}
      onSubmit={(event) => {
        // Keep the original inputs (including passwords) in the browser on error.
        event.preventDefault();
        if (pending || review) return;
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        if (confirmation) setReview(data);
        else startTransition(() => submit(data));
      }}
    >
      <fieldset className={cn("min-w-0", className)} disabled={pending || !action}>{children}</fieldset>
      {pending && <p role="status" className="mt-2 text-sm text-muted-foreground">Guardando…</p>}
      {!pending && state.status === "error" && (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">{state.message}</p>
      )}
      {review && confirmation && <ConfirmDialog message={confirmation} label={confirmLabel ?? "Confirmar"}
        cancel={() => setReview(undefined)} confirm={() => startTransition(() => submit(review))} />}
    </form>
  );
}
