import { MobileNav } from "@/components/layout/mobile-nav";
import { logoutAction } from "@/app/(auth)/actions";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { BookingSearch } from "./booking-search";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { AppRole } from "@/modules/auth/types";

type TopbarProps = {
  role: AppRole;
  dualAccess?: boolean;
  permissions?: readonly string[] | null;
  user: {
    name: string;
    email: string;
  };
  logoutFormAction?: (formData: FormData) => void | Promise<void>;
};

function getRoleLabel(role: AppRole) {
  switch (role) {
    case "super_admin":
      return "Superadministrador";
    case "admin":
      return "Administrador";
    case "collaborator":
      return "Colaborador";
    case "operator":
      return "Operador";
    case "member":
      return "Miembro";
    case "student":
      return "Estudiante";
    default:
      return "Staff";
  }
}

function getUserInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function Topbar({
  role,
  dualAccess,
  permissions,
  user,
  logoutFormAction = logoutAction,
}: TopbarProps) {
  return (
    <header className="z-10 flex h-14 shrink-0 items-center justify-between gap-1 border-b bg-card px-2 sm:h-16 sm:gap-4 sm:px-6 xl:px-8">
      <MobileNav role={role} dualAccess={dualAccess} permissions={permissions} />
      {role === "student" ? (
        <span className="text-sm font-semibold text-muted-foreground">Aula virtual</span>
      ) : <BookingSearch role={role} />}

      {/* Right actions */}
      <div className="flex items-center gap-2">
        <ThemeToggle />

        <div className="mx-1 hidden h-5 w-px bg-border/70 sm:block" aria-hidden="true" />

        {/* User pill */}
        <div className="hidden min-w-0 items-center gap-2.5 sm:flex">
          <Avatar className="h-7 w-7 shrink-0">
            <AvatarFallback className="bg-primary/15 text-[10px] font-bold text-primary">
              {getUserInitials(user.name)}
            </AvatarFallback>
          </Avatar>
          <div className="hidden min-w-0 sm:block">
            <p className="max-w-[22vw] truncate text-sm font-semibold leading-tight text-foreground">
              {user.name}
            </p>
            <p className="mt-0.5 text-xs leading-tight text-muted-foreground">
              {dualAccess ? "Creador y estudiante" : getRoleLabel(role)}
            </p>
          </div>
        </div>

        <form action={logoutFormAction}>
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            className="rounded-lg text-muted-foreground hover:text-foreground"
            aria-label="Cerrar sesión"
          >
            Salir
          </Button>
        </form>
      </div>
    </header>
  );
}
