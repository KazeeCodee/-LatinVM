import Link from "next/link";
import { FolderClosed } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { MemberOverview } from "@/components/member/member-overview";
import { Button } from "@/components/ui/button";
import { requireMemberContext } from "@/modules/auth/queries";
import { listExpiringDeliveries } from "@/modules/deliveries/queries";
import { getMemberPortalSnapshot } from "@/modules/member-portal/queries";

export const metadata = { title: "Mi estudio" };

export default async function MemberHomePage() {
  const { profile } = await requireMemberContext();
  const [data, expiring] = await Promise.all([
    getMemberPortalSnapshot(profile.id),
    listExpiringDeliveries(profile.id),
  ]);

  if (!data) {
    return (
      <div className="rounded-[28px] border border-border/70 bg-card p-7 shadow-sm">
        <h1 className="mb-2 text-xl font-semibold">Mi estudio</h1>
        <p className="text-sm text-muted-foreground">
          No encontramos una ficha activa para este acceso. Escribile al staff para revisar tu cuenta.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mi estudio"
        actions={
          <Button asChild variant="outline">
            <Link href="/member/bookings?entregas=recordings">
              <FolderClosed aria-hidden /> Mis grabaciones
            </Link>
          </Button>
        }
      />
      <MemberOverview data={data} expiring={expiring} />
    </div>
  );
}
