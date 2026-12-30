import type { ReactNode } from "react";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Workspace } from "@/components/layout/workspace";
import type { AppRole } from "@/modules/auth/types";

type AppShellProps = {
  children: ReactNode;
  role: AppRole;
  dualAccess?: boolean;
  permissions?: readonly string[] | null;
  user: { name: string; email: string };
};

export function AppShell({ children, role, dualAccess, permissions, user }: AppShellProps) {
  const combined = dualAccess && (role === "member" || role === "student");
  return (
    <div className="flex h-dvh min-h-0 overflow-hidden bg-background">
      <a
        href="#contenido"
        className="sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:not-sr-only focus:rounded-lg focus:bg-card focus:p-3"
      >
        Saltar al contenido
      </a>
      <DesktopSidebar role={role} dualAccess={combined} permissions={permissions} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Topbar role={role} dualAccess={combined} permissions={permissions} user={user} />
        <Workspace>{children}</Workspace>
      </div>
    </div>
  );
}
