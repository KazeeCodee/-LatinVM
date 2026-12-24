import { BackLink } from "@/components/layout/back-link";
import { redirect } from "next/navigation";
import { AdminSpaceDetail } from "@/components/spaces/admin-space-detail";
import { canManageSpaces } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { getSpaceDetail } from "@/modules/spaces/queries";

type SpaceDetailPageProps = {
  params: Promise<{
    spaceId: string;
  }>;
};

export const metadata = { title: "Detalle de espacio" };

export default async function SpaceDetailPage({ params }: SpaceDetailPageProps) {
  const { profile } = await requireStaffContext();

  if (!canManageSpaces(profile)) {
    redirect("/admin");
  }

  const { spaceId } = await params;
  const space = await getSpaceDetail(spaceId);

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/admin/spaces" label="Espacios" />
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{space.name}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          {space.description ?? "Todavía no hay una descripción operativa para este espacio."}
        </p>
      </div>

      <AdminSpaceDetail space={space} />
    </div>
  );
}
