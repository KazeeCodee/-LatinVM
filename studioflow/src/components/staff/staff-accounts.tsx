"use client";

import { PasswordInput } from "@/components/ui/password-input";
import { NativeSelect } from "@/components/ui/native-select";
import { useState, useTransition, type FormEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import { canAssignStaffRole } from "@/lib/permissions/guards";
import type { AppRole } from "@/modules/auth/types";
import { createStaffUserAction, updateStaffUserAction } from "@/modules/staff-users/actions";
import type { listStaffUsers } from "@/modules/staff-users/queries";
import { EditorDialog } from "@/components/ui/editor-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Account = Omit<Awaited<ReturnType<typeof listStaffUsers>>[number], "createdAt" | "updatedAt">;
const roles = { operator: "Operador", admin: "Administrador", super_admin: "Superadministrador" };
const statuses = { active: "Activo", inactive: "Inactivo", suspended: "Suspendido" };

export function StaffAccounts({ users, currentUserId, currentRole }: {
  users: Account[]; currentUserId: string; currentRole: AppRole;
}) {
  const [editor, setEditor] = useState<Account | "new">();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();
  const user = editor === "new" ? undefined : editor;

  function close() {
    setEditor(undefined);
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setError("");
    setNotice("");
    start(async () => {
      const result = await (user ? updateStaffUserAction(data) : createStaffUserAction(data));
      if (result?.status === "error") return setError(result.message);
      close();
      setNotice(user ? "Cambios guardados." : "Cuenta creada.");
    });
  }

  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h2 className="font-semibold">Accesos internos</h2>
          <p className="text-sm text-muted-foreground">{currentRole === "admin"
            ? "Tu cuenta y las de los operadores." : "Cuentas de administración y operación del estudio."}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setEditor("new")}><Plus />Nueva cuenta</Button>
      </div>
      {notice && <p role="status" className="pt-3 text-sm font-medium">{notice}</p>}
      <ul className="divide-y">
        {users.map((account) => (
          <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 py-3 last:pb-0">
            <div className="min-w-0 text-sm">
              <p className="font-semibold break-words">{account.fullName}{account.id === currentUserId && " · Tu cuenta"}</p>
              <p className="break-all text-muted-foreground">{account.email}</p>
              <p className="mt-1 text-xs">{roles[account.role as keyof typeof roles]} · {statuses[account.status]}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setEditor(account)} aria-label={"Editar cuenta de " + account.fullName}><Pencil />Editar</Button>
          </li>
        ))}
      </ul>
      {editor && <EditorDialog pending={pending} close={close} title={user ? "Editar cuenta" : "Nueva cuenta"}
        description={user?.email ?? "Definí el rol y la contraseña de ingreso."}>
        <form onSubmit={submit} aria-busy={pending} className="flex min-h-0 flex-col">
          <div className="overflow-y-auto overscroll-contain p-4 sm:p-6">
            <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2" disabled={pending}>
              {user && <input type="hidden" name="userId" value={user.id} />}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="account-name">Nombre completo</Label>
                <Input id="account-name" name="fullName" defaultValue={user?.fullName} required />
              </div>
              {!user && <div className="space-y-2">
                <Label htmlFor="account-email">Correo electrónico</Label>
                <Input id="account-email" name="email" type="email" required />
              </div>}
              <div className="space-y-2">
                <Label htmlFor="account-phone">Teléfono</Label>
                <Input id="account-phone" name="phone" type="tel" defaultValue={user?.phone ?? ""} />
              </div>
              {user && user.id === currentUserId ? <>
                <input type="hidden" name="role" value={user.role} />
                <input type="hidden" name="status" value="active" />
              </> : <>
                <div className="space-y-2">
                  <Label htmlFor="account-role">Rol</Label>
                  <NativeSelect id="account-role" name="role" defaultValue={user?.role ?? "operator"}>
                    {Object.entries(roles).filter(([role]) => canAssignStaffRole(currentRole, role as AppRole))
                      .map(([role, label]) => <option key={role} value={role}>{label}</option>)}
                  </NativeSelect>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="account-status">Estado</Label>
                  <NativeSelect id="account-status" name="status" defaultValue={user?.status ?? "active"}>
                    {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </NativeSelect>
                </div>
              </>}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="account-password">{user ? "Nueva contraseña (opcional)" : "Contraseña inicial"}</Label>
                <PasswordInput id="account-password" name="password" autoComplete="new-password" minLength={8} required={!user} />
              </div>
            </fieldset>
          </div>
          <div className="space-y-3 border-t bg-card p-4 sm:px-6">
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" disabled={pending} onClick={close}>Cancelar</Button>
              <Button type="submit" disabled={pending}>{pending ? "Guardando…" : user ? "Guardar cambios" : "Crear cuenta"}</Button>
            </div>
          </div>
        </form>
      </EditorDialog>}
    </section>
  );
}
