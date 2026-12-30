import { redirect } from "next/navigation";
import { requireMemberContext } from "@/modules/auth/queries";

export default async function MemberSpacesPage() {
  await requireMemberContext();
  redirect("/member/bookings/new");
}
