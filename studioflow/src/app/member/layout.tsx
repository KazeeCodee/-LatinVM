import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requireMemberContext } from "@/modules/auth/queries";

type MemberLayoutProps = {
  children: ReactNode;
};

export default async function MemberLayout({ children }: MemberLayoutProps) {
  const { profile } = await requireMemberContext();

  return (
    <AppShell
      role={profile.role}
      dualAccess={profile.dualAccess}
      user={{
        name: profile.fullName,
        email: profile.email,
      }}
    >
      {children}
    </AppShell>
  );
}
