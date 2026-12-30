"use client";

import { useState, useTransition, type ReactNode, type FormEvent } from "react";
import { Check, LoaderCircle, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { saveAcademy } from "./actions";
import type { Question, Student } from "./domain";

export function Form({
  action,
  id,
  submit,
  children,
  confirm,
  secondary = false,
  className = "",
}: {
  action: string;
  id?: string;
  submit: string;
  children?: ReactNode;
  confirm?: string;
  secondary?: boolean;
  className?: string;
}) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (confirm && !window.confirm(confirm))) return;
    const data = new FormData(event.currentTarget);
    setError("");
    start(async () => {
      const result = await saveAcademy(data);
      if (result?.error) setError(result.error);
    });
  }
  return (
    <form onSubmit={send} className={"min-w-0 space-y-5 " + className} aria-busy={busy}>
      <input type="hidden" name="action" value={action} />
      {id && <input type="hidden" name="id" value={id} />}
      {children}
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
        >
          {error}
        </p>
      )}
      {submit && (
        <Button variant={secondary ? "outline" : "default"} type="submit" disabled={busy}>
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : !secondary && <Check aria-hidden />}
          {busy ? "Guardando…" : submit}
        </Button>
      )}
    </form>
  );
}

export function QuizBuilder({ initial }: { initial: Question[] }) {
  const [items, setItems] = useState(initial);
  function replace(i: number, q: Question) {
    setItems(items.map((item, n) => (i === n ? q : item)));
  }
  function add(kind: Question["kind"]) {
    const common = { prompt: "", points: 1 };
    setItems([
      ...items,
      kind === "text" ? { ...common, kind } : { ...common, kind, options: ["", ""], correct: 0 },
    ]);
  }
  return (
    <div className="space-y-4 border-t pt-5">
      <input type="hidden" name="quiz" value={JSON.stringify(items)} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Cuestionario</h2>
        <span className="text-sm text-muted-foreground">
          {items.length} preguntas · {items.reduce((s, q) => s + q.points, 0)} pts
        </span>
      </div>
      {!items.length && (
        <p className="text-sm text-muted-foreground">
          Es opcional. Sin preguntas, el estudiante puede marcar la clase como completada.
        </p>
      )}
      {items.map((item, i) => (
        <fieldset key={i} className="min-w-0 space-y-4 rounded-xl border bg-background/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              {i + 1}. {item.kind === "choice" ? "Opción múltiple" : "Respuesta a desarrollar"}
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={"Quitar pregunta " + (i + 1)}
              onClick={() => setItems(items.filter((_, n) => n !== i))}
            >
              <Trash2 />
            </Button>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_4.5rem] gap-3">
            <label className="grid gap-2 text-sm">
              Pregunta
              <Input
                required
                maxLength={800}
                value={item.prompt}
                onChange={(e) => replace(i, { ...item, prompt: e.target.value })}
              />
            </label>
            <label className="grid gap-2 text-sm">
              Puntos
              <Input
                required
                type="number"
                min={1}
                max={100}
                value={item.points || ""}
                onChange={(e) => replace(i, { ...item, points: Number(e.target.value) })}
              />
            </label>
          </div>
          {item.kind === "choice" && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Marcá la respuesta correcta.</p>
              {item.options.map((option, index) => (
                <div className="flex items-center gap-2" key={index}>
                  <input
                    className="size-4 shrink-0 accent-primary"
                    aria-label={"Correcta " + (index + 1)}
                    name={"correct" + i}
                    type="radio"
                    checked={item.correct === index}
                    onChange={() => replace(i, { ...item, correct: index })}
                  />
                  <Input
                    required
                    maxLength={300}
                    aria-label={"Opción " + (index + 1)}
                    placeholder={"Opción " + (index + 1)}
                    value={option}
                    onChange={(e) =>
                      replace(i, {
                        ...item,
                        options: item.options.map((v, n) => (n === index ? e.target.value : v)),
                      })
                    }
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    disabled={item.options.length <= 2}
                    aria-label={"Quitar opción " + (index + 1)}
                    onClick={() =>
                      replace(i, {
                        ...item,
                        options: item.options.filter((_, n) => index !== n),
                        correct:
                          item.correct === index ? 0 : item.correct > index ? item.correct - 1 : item.correct,
                      })
                    }
                  >
                    <X />
                  </Button>
                </div>
              ))}
              {item.options.length < 8 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => replace(i, { ...item, options: [...item.options, ""] })}
                >
                  <Plus />
                  Otra opción
                </Button>
              )}
            </div>
          )}
        </fieldset>
      ))}
      {items.length < 40 && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => add("choice")}>
            <Plus />
            Opción múltiple
          </Button>
          <Button type="button" variant="outline" onClick={() => add("text")}>
            <Plus />A desarrollar
          </Button>
        </div>
      )}
    </div>
  );
}

export function BillingSelector({ subscription, manual }: { subscription: ReactNode; manual: ReactNode }) {
  const [mode, setMode] = useState<Student["billing_mode"]>("subscription");
  return (
    <fieldset className="min-w-0 space-y-4">
      <legend className="text-sm font-medium">Modalidad de acceso</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {(["subscription", "manual"] as const).map((value) => (
          <label
            key={value}
            className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium has-checked:border-primary has-checked:bg-primary/5"
          >
            <input
              type="radio"
              className="size-4 shrink-0 accent-primary"
              name="billing_mode"
              value={value}
              checked={value === mode}
              onChange={() => setMode(value)}
            />
            {value === "subscription" ? "Suscripción por Mercado Pago" : "Acceso manual"}
          </label>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">La modalidad queda fija al crear la cuenta.</p>
      {mode === "manual" ? manual : subscription}
    </fieldset>
  );
}

export function AccessSelector({
  all,
  courses,
  selected,
}: {
  all: boolean;
  courses: { id: string; title: string }[];
  selected: string[];
}) {
  const [specific, setSpecific] = useState(!all);
  return (
    <div className="space-y-3">
      <label className="grid gap-2 text-sm font-medium">
        Cursos incluidos en el plan
        <NativeSelect
          name="access"
          value={specific ? "selected" : "all"}
          onChange={(e) => setSpecific(e.target.value === "selected")}
        >
          <option value="all">Todos los cursos publicados</option>
          <option value="selected">Solo los cursos seleccionados abajo</option>
        </NativeSelect>
      </label>
      <p className="text-sm text-muted-foreground">
        El estudiante elige en cuáles inscribirse desde Explorar cursos. Cambiar el plan conserva sus
        inscripciones y su avance.
      </p>
      <div hidden={!specific} className="max-h-64 overflow-y-auto rounded-lg border px-3 py-2">
        {courses.map((c) => (
          <label key={c.id} className="flex items-center gap-2 py-2 text-sm">
            <input
              name="course"
              type="checkbox"
              className="size-4 accent-primary"
              value={c.id}
              defaultChecked={selected.includes(c.id)}
            />
            {c.title}
          </label>
        ))}
        {!courses.length && <p className="text-sm text-muted-foreground">Primero creá un curso.</p>}
      </div>
    </div>
  );
}
