"use client";

import { PasswordInput } from "@/components/ui/password-input";
import { NativeSelect } from "@/components/ui/native-select";
import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Check, LockKeyhole } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { abilities, abilityKeys, presets } from "@/lib/permissions/collaborator";
import type { Worker } from "@/modules/personnel/queries";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function WorkerFields({ worker }: { worker?: Worker }) {
  const [selected, setSelected] = useState<string[]>(worker?.permissions ?? []);
  return (
    <>
      {worker && (
        <>
          <input type="hidden" name="profileId" value={worker.id} />
          <input type="hidden" name="version" value={worker.version} />
        </>
      )}
      <div className="grid gap-4 text-sm font-medium sm:grid-cols-2 [&>label>input]:mt-1.5">
        <label>Nombre y apellido
          <Input name="fullName" required minLength={3} defaultValue={worker?.fullName} autoComplete="off" />
        </label>
        <label>Correo de acceso
          <Input name="email" type="email" required disabled={!!worker} defaultValue={worker?.email} autoComplete="off" />
        </label>
        <label>Teléfono de contacto
          <Input name="phone" type="tel" maxLength={30} defaultValue={worker?.phone ?? ""} autoComplete="off" />
        </label>
        <label>Puesto o función
          <Input name="position" placeholder="Ej. Técnica de sonido" required minLength={2} maxLength={100} defaultValue={worker?.position} />
        </label>
        <div className="space-y-1.5">
          <label htmlFor="worker-password">{worker ? "Nueva contraseña (opcional)" : "Contraseña inicial"}</label>
          <PasswordInput id="worker-password" name="password" minLength={8} required={!worker} autoComplete="new-password" placeholder="Mínimo 8 caracteres" />
        </div>
        {worker ? (
          <label>Estado de acceso
            <NativeSelect name="status" defaultValue={worker.status} className="mt-1.5">
              <option value="active">Activo</option>
              <option value="suspended">Suspendido</option>
              <option value="inactive">Inactivo</option>
            </NativeSelect>
          </label>
        ) : (
          <div>Tipo de cuenta
            <p className="mt-1.5 flex h-9 items-center gap-2 rounded-lg border bg-muted/40 px-3 text-muted-foreground">
              <LockKeyhole className="size-4" />Colaborador
            </p>
          </div>
        )}
        <label className="sm:col-span-2">Descripción
          <Textarea name="description" maxLength={1000} className="mt-1.5" placeholder="Responsabilidades y tareas en el estudio" defaultValue={worker?.description} />
        </label>
      </div>

      <section className="space-y-3 border-t pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Permisos del colaborador</h3>
          <span role="status" className="text-xs font-medium text-muted-foreground tabular-nums">{selected.length} de {abilityKeys.length} activos</span>
        </div>
        <p className="text-sm text-muted-foreground">
          Siempre puede consultar reservas. Personal, accesos internos y Configuración quedan excluidos, incluso con acceso total.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Configuraciones de acceso">
          {Object.values(presets).map(({ label, permissions }) => {
            const active = selected.length === permissions.length && permissions.every((p) => selected.includes(p));
            return (
              <Button type="button" key={label} variant={active ? "default" : "outline"} size="sm"
                aria-pressed={active} onClick={() => setSelected([...permissions])}>
                {active && <Check aria-hidden />}{label}
              </Button>
            );
          })}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {abilityKeys.map((permission) => {
            const enabled = selected.includes(permission);
            return (
              <label key={permission} className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-xl border bg-card p-3 text-sm transition-colors hover:border-primary/60", enabled && "border-primary/40 bg-primary/5")}>
                <span><span className="block font-medium">{abilities[permission][0]}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{abilities[permission][1]}</span>
                </span>
                <Switch name="permissions" aria-label={abilities[permission][0]} value={permission}
                  checked={enabled} onChange={(e) => setSelected(e.target.checked
                    ? [...selected, permission] : selected.filter((item) => item !== permission))} />
              </label>
            );
          })}
        </div>
      </section>
    </>
  );
}
