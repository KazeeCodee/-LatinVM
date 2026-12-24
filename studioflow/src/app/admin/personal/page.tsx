import { AccessLink, StaffAccess } from "@/components/staff/staff-access";
import { redirect } from "next/navigation";
import { PersonnelWorkspace } from "@/components/personnel/personnel-workspace";
import { formatStudioDateTimeInputValue } from "@/lib/datetime";
import { canManagePersonnel } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { loadPersonnel } from "@/modules/personnel/queries";
import { isoDay, monthSchema } from "@/modules/personnel/schema";

export const metadata = { title: "Personal" };

export default async function PersonnelPage({
  searchParams,
}: { searchParams: Promise<{ mes?: string; persona?: string; semana?: string; accesos?: string }> }) {
  const { profile } = await requireStaffContext();
  if (!canManagePersonnel(profile.role)) redirect("/admin");
  const today = formatStudioDateTimeInputValue(new Date()).slice(0, 10);
  const params = await searchParams;
  const month = monthSchema.safeParse(params.mes).data ?? today.slice(0, 7);
  const week = isoDay.safeParse(params.semana).data;
  const data = await loadPersonnel(month, today, params.persona, week);
  const open = params.accesos === "1";
  return <PersonnelWorkspace data={data} accessLink={<AccessLink path="/admin/personal" open={open} />}
    accounts={<StaffAccess profile={profile} open={open} />} />;
}
