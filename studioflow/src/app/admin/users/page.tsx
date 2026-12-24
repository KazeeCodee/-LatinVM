import { redirect } from "next/navigation";
import { requireStaffContext } from "@/modules/auth/queries";

// Keep old bookmarks working without another user management screen.
export default async function AdminUsersPage() {
  const { profile } = await requireStaffContext();
  if (profile.role === "super_admin") redirect("/admin/personal?accesos=1");
  if (profile.role === "admin") redirect("/admin/settings?accesos=1");
  redirect("/admin");
}
