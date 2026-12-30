import { redirect } from "next/navigation";
import { getDefaultRouteForRole } from "@/lib/permissions/guards";
import { requireAuthenticatedContext } from "@/modules/auth/queries";

export default async function Home() {
  const { profile } = await requireAuthenticatedContext();
  redirect(getDefaultRouteForRole(profile.role, profile.permissions));
}
