import { redirect } from "next/navigation";
import { requireMemberContext } from "@/modules/auth/queries";

export default async function MemberSpaceDetailPage({ params }: {
  params: Promise<{ spaceId: string }>;
}) {
  await requireMemberContext();
  const { spaceId } = await params;
  redirect(`/member/bookings/new?spaceId=${encodeURIComponent(spaceId)}`);
}
