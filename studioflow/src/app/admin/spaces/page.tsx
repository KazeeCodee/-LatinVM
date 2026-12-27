import { hourCount } from "@/lib/quota-label";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SpaceStatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SpacesGrid } from "@/components/spaces/spaces-grid";
import { SpacesViewToggle } from "@/components/spaces/spaces-view-toggle";
import { AdminResourceRow } from "@/components/admin/admin-resource-row";
import { canManageSpaces } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { listSpaces } from "@/modules/spaces/queries";
import { ImageIcon } from "lucide-react";

type SpacesPageProps = {
  searchParams: Promise<{ view?: string }>;
};

export const metadata = { title: "Espacios" };

export default async function SpacesPage({ searchParams }: SpacesPageProps) {
  const { profile } = await requireStaffContext();

  if (!canManageSpaces(profile)) {
    redirect("/admin");
  }

  const [items, params] = await Promise.all([listSpaces(), searchParams]);
  const isGrid = params.view === "grid";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Espacios"
        actions={
          <>
            <SpacesViewToggle />
            <Button asChild>
              <Link href="/admin/spaces/new">
                <Plus aria-hidden />
                Nuevo espacio
              </Link>
            </Button>
          </>
        }
      />

      {isGrid ? (
        <SpacesGrid spaces={items} />
      ) : (
        <Card className="rounded-2xl border-border/60 shadow-sm">
          <CardContent className="p-0">
            {items.length === 0 ? (
              <EmptyState
                icon={<ImageIcon className="h-6 w-6" />}
                title="No hay espacios creados"
                description="Creá el primer espacio para empezar a gestionar reservas."
                action={
                  <Button asChild size="sm" className="rounded-xl">
                    <Link href="/admin/spaces/new">
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Crear espacio
                    </Link>
                  </Button>
                }
              />
            ) : (
              <Table className="records">
                <TableHeader>
                  <TableRow className="border-none bg-muted/30 hover:bg-muted/30">
                    <TableHead className="py-3 text-xs font-semibold uppercase tracking-wide">
                      Espacio
                    </TableHead>
                    <TableHead className="py-3 text-xs font-semibold uppercase tracking-wide">
                      Estado
                    </TableHead>
                    <TableHead className="py-3 text-right text-xs font-semibold uppercase tracking-wide">
                      Consumo por hora
                    </TableHead>
                    <TableHead className="py-3 text-right text-xs font-semibold uppercase tracking-wide">
                      Mínimo
                    </TableHead>
                    <TableHead className="py-3 text-right text-xs font-semibold uppercase tracking-wide">
                      Máximo
                    </TableHead>
                    <TableHead className="py-3 text-right text-xs font-semibold uppercase tracking-wide">
                      Media
                    </TableHead>
                    <TableHead className="py-3 text-right text-xs font-semibold uppercase tracking-wide">
                      Acción
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((space) => {
                    const mediaCount =
                      (space.galleryUrls?.length ?? 0) + (space.videoLinks?.length ?? 0);
                    return (
                      <AdminResourceRow
                        key={space.id}
                        href={`/admin/spaces/${space.id}`}
                        label={space.name}
                        className="group border-border/40 transition-colors hover:bg-muted/30"
                      >
                        <TableCell data-label="Espacio" className="py-3">
                          <span className="font-semibold text-foreground">
                            {space.name}
                          </span>
                          <p className="mt-0.5 text-xs text-muted-foreground">{space.slug}</p>
                        </TableCell>
                        <TableCell data-label="Estado" className="py-3">
                          <SpaceStatusBadge
                            status={space.status as "active" | "inactive" | "maintenance"}
                          />
                        </TableCell>
                        <TableCell data-label="Consumo por hora" className="py-3 text-right tabular-nums text-sm">
                          {hourCount(space.hourlyQuotaCost)} del plan
                        </TableCell>
                        <TableCell data-label="Mínimo" className="py-3 text-right tabular-nums text-sm text-muted-foreground">
                          {space.minBookingHours}h
                        </TableCell>
                        <TableCell data-label="Máximo" className="py-3 text-right tabular-nums text-sm text-muted-foreground">
                          {space.maxBookingHours}h
                        </TableCell>
                        <TableCell data-label="Media" className="py-3 text-right">
                          {mediaCount > 0 ? (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                              {mediaCount}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground/50">—</span>
                          )}
                        </TableCell>
                      </AdminResourceRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
