import { redirect } from "next/navigation";
import { hasAbility } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { getAdminDashboardData } from "@/modules/dashboard/queries";

export const metadata = { title: "Resumen del estudio" };

export default async function AdminHomePage() {
  const { profile } = await requireStaffContext();
  if (!hasAbility(profile, "dashboard")) redirect("/admin/bookings");
  const now = new Date();
  const data = await getAdminDashboardData(now);

  return <AdminDashboard data={data} role={profile.role} permissions={profile.permissions} now={now} />;
}
