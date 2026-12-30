import { redirect } from "next/navigation";
import { hasAbility } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { getAdminDashboardData } from "@/modules/dashboard/queries";
import { countPendingDriveCleanups } from "@/modules/deliveries/registry-queries";
import { canManageDeliveries } from "@/modules/deliveries/domain";
import { countRecoveryRequests } from "@/modules/deliveries/queries";

export const metadata = { title: "Resumen del estudio" };

export default async function AdminHomePage() {
  const { profile } = await requireStaffContext();
  if (!hasAbility(profile, "dashboard")) redirect("/admin/bookings");
  const now = new Date();
  const manager = canManageDeliveries(profile.role);
  const [data, recoveryRequests, pendingDriveCleanups] = await Promise.all([
    getAdminDashboardData(now),
    manager ? countRecoveryRequests() : 0,
    manager ? countPendingDriveCleanups() : 0,
  ]);

  return (
    <AdminDashboard
      data={data}
      role={profile.role}
      permissions={profile.permissions}
      now={now}
      recoveryRequests={recoveryRequests}
      pendingDriveCleanups={pendingDriveCleanups}
    />
  );
}
