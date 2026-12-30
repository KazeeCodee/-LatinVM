import Link from "next/link";
import { CalendarDays, FolderClosed } from "lucide-react";
import { MemberProfileSettings } from "@/components/member/member-profile-settings";
import { Button } from "@/components/ui/button";
import { requireMemberContext } from "@/modules/auth/queries";
import {
  changeMemberPasswordAction,
  updateMemberProfileAction,
} from "@/modules/member-portal/actions";
import { getMemberProfileSnapshot } from "@/modules/member-portal/queries";

export const metadata = { title: "Mi perfil" };

export default async function MemberProfilePage() {
  const { profile } = await requireMemberContext();
  const memberProfile = await getMemberProfileSnapshot(profile.id);

  if (!memberProfile) {
    return (
      <div className="rounded-[28px] border border-border/70 bg-card p-7 shadow-sm">
        <p className="text-sm text-muted-foreground">
          No pudimos cargar tu perfil. Probá de nuevo en unos minutos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Perfil</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Tus datos y acceso</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Actualizá tu información básica y cambiá la contraseña de acceso cuando lo necesites.
        </p>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5">
        <div>
          <h2 className="font-semibold">Reservas y grabaciones</h2>
          <p className="mt-1 text-sm text-muted-foreground">Consultá tus sesiones y los archivos que compartió el estudio.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/member/bookings"><CalendarDays aria-hidden /> Mis reservas</Link>
          </Button>
          <Button asChild>
            <Link href="/member/bookings?entregas=recordings"><FolderClosed aria-hidden /> Mis grabaciones</Link>
          </Button>
        </div>
      </section>

      <MemberProfileSettings
        profile={memberProfile}
        updateProfileAction={updateMemberProfileAction}
        changePasswordAction={changeMemberPasswordAction}
      />
    </div>
  );
}
