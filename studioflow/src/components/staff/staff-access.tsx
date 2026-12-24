import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canAssignStaffRole, canManageStaffUsers } from "@/lib/permissions/guards";
import type { AppRole } from "@/modules/auth/types";
import { listStaffUsers } from "@/modules/staff-users/queries";
import { StaffAccounts } from "./staff-accounts";

type Props = { profile: { id: string; role: AppRole }; open: boolean };

export function AccessLink({ path, open }: { path: string; open: boolean }) {
  return <Button variant="outline" asChild>
    <Link href={path + (open ? "" : "?accesos=1")} aria-expanded={open}>
      <KeyRound />{open ? "Cerrar accesos" : "Accesos internos"}
    </Link>
  </Button>;
}

export async function StaffAccess({ profile, open }: Props) {
  if (!open || !canManageStaffUsers(profile.role)) return null;
  const users = (await listStaffUsers())
    .filter((user) => user.id === profile.id || canAssignStaffRole(profile.role, user.role))
    .map(({ id, fullName, role, status, email, phone }) => ({ id, fullName, role, status, email, phone }));
  return <StaffAccounts users={users} currentUserId={profile.id} currentRole={profile.role} />;
}
