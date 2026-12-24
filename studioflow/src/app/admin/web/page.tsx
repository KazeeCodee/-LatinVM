import { redirect } from "next/navigation";
import { canManageWebsite } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { readPublication } from "@/modules/website/store";
import { WebsiteEditor } from "./website-editor";

export const metadata = { title: "Página web" };

export default async function WebsitePage() {
  const { profile } = await requireStaffContext();
  if (!canManageWebsite(profile.role)) redirect("/admin");
  const publication = await readPublication();
  return <WebsiteEditor initial={publication} site={process.env.LATINVM_SITE_URL || "https://www.latinvm.com/"} />;
}
