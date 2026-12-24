import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requireStaffContext } from "@/modules/auth/queries";

type AdminLayoutProps = {
  children: ReactNode;
};

export default async function AdminLayout({ children }: AdminLayoutProps) {
  const { profile } = await requireStaffContext();

  return (
    <AppShell
      role={profile.role}
      permissions={profile.permissions}
      user={{
        name: profile.fullName,
        email: profile.email,
      }}
    >
      {children}
    </AppShell>
  );
}
