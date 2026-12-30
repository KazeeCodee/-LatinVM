"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { checkPortalAccess } from "@/modules/members/access-check";

type Lookup = Awaited<ReturnType<typeof checkPortalAccess>> | { state: "unknown" };

export function PortalAccessFields({ area }: { area: "member" | "student" }) {
  const student = area === "student";
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<Lookup>();
  const name = student ? "name" : "fullName";
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);

  useEffect(() => {
    if (!valid) return;
    let current = true;
    const timer = setTimeout(() => {
      checkPortalAccess(area, email).then(
        (match) => { if (current) setResult(match); },
        () => { if (current) setResult({ state: "unknown" }); },
      );
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [area, email, valid]);

  const linked = result?.state === "link";
  const blocked = result?.state === "blocked";
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="email">{student ? "Correo electrónico" : "Email"}</Label>
        <Input id="email" name="email" type="email" placeholder="ana@correo.com" maxLength={254} required
          aria-describedby="access-help"
          onChange={(event) => {
            const value = event.currentTarget.value.trim().toLowerCase();
            if (value !== email) {
              setEmail(value);
              setResult(undefined);
            }
          }} />
        <p id="access-help" className="text-xs text-muted-foreground" role="status">
          {!result && valid ? "Verificando correo…"
            : result?.state === "unknown" ? "Volveremos a verificar el correo al guardar."
            : `Si ya tiene acceso de ${student ? "Creador" : "Estudiante"}, usá el mismo correo.`}
        </p>
      </div>
      {blocked ? (
        <p role="alert" className="self-center text-sm text-destructive">{result.message}</p>
      ) : linked ? (
        <p role="status" className="rounded-lg border bg-muted/40 p-3 text-sm">
          Ya tiene acceso de {student ? "Creador" : "Estudiante"}. Al guardar se agrega {student ? "Estudiante" : "Creador"} a su panel y conserva su contraseña.
        </p>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña inicial</Label>
          <PasswordInput id="password" name="password" minLength={8} maxLength={128}
            placeholder="Mínimo 8 caracteres" required={result?.state === "new"} />
          <p className="text-xs text-muted-foreground">Solo para cuentas nuevas.</p>
        </div>
      )}
      {(!student || !linked) && (
        <>
          <div className="space-y-2">
            <Label htmlFor={name}>{student ? "Nombre completo" : "Nombre y apellido"}</Label>
            <Input id={name} name={name} placeholder="Ana Pérez" minLength={2} maxLength={140} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Teléfono (opcional)</Label>
            <Input id="phone" name="phone" type="tel" maxLength={40} placeholder="+54 11 ..." />
          </div>
        </>
      )}
    </>
  );
}
