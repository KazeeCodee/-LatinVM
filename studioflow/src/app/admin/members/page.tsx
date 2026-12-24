import Form from "next/form";
import { Input } from "@/components/ui/input";
import { parseListParams, pageSize, type ListParams } from "@/lib/list-page";
import { ListPagination } from "@/components/layout/list-pagination";
import { MemberStatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { AdminResourceRow } from "@/components/admin/admin-resource-row";
import { formatStudioDate } from "@/lib/datetime";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { canManageMembers } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { listMembers } from "@/modules/members/queries";

export const metadata = { title: "Miembros" };

export default async function MembersPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const { profile } = await requireStaffContext();

  if (!canManageMembers(profile)) {
    redirect("/admin");
  }

  const { query, page } = parseListParams(await searchParams);
  const items = await listMembers(query, page);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Miembros"
        actions={
          <Button asChild>
            <Link href="/admin/members/new">
              <Plus aria-hidden />
              Nuevo miembro
            </Link>
          </Button>
        }
      />

      <Form key={query} role="search" aria-label="Miembros" action="/admin/members" className="flex flex-wrap items-center gap-2">
        <Input className="min-w-40 max-w-md flex-1" type="search" name="q" defaultValue={query}
          aria-label="Buscar miembros" maxLength={100} placeholder="Buscar miembro" title="Nombre, correo o teléfono" />
        <Button variant="outline" type="submit">Buscar</Button>
        {query && <Link className="text-sm underline" href="/admin/members">Limpiar</Link>}
      </Form>

      <Card className="rounded-xl border-border">
        <CardHeader>
          <CardTitle>Listado actual</CardTitle>
        </CardHeader>
        <CardContent>
          <Table className="records">
            <TableHeader>
              <TableRow>
                <TableHead>Miembro</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Cupos restantes</TableHead>
                <TableHead>Vence</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    {query ? "No encontramos miembros para esa búsqueda." : "Todavía no hay miembros creados."}
                  </TableCell>
                </TableRow>
              ) : (
                items.slice(0, pageSize).map((member) => (
                  <AdminResourceRow
                    key={member.id}
                    href={`/admin/members/${member.id}`}
                    label={member.fullName}
                  >
                    <TableCell data-label="Miembro">
                      <div>
                        <p className="font-medium">{member.fullName}</p>
                        <p className="text-xs text-muted-foreground">{member.email}</p>
                      </div>
                    </TableCell>
                    <TableCell data-label="Estado"><MemberStatusBadge status={member.status} /></TableCell>
                    <TableCell data-label="Plan">{member.planName ?? "Sin plan"}</TableCell>
                    <TableCell data-label="Cupos restantes">{member.quotaRemaining ?? "-"}</TableCell>
                    <TableCell data-label="Vence">{member.activePlanEndsAt ? formatStudioDate(member.activePlanEndsAt) : "-"}</TableCell>
                  </AdminResourceRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <ListPagination path="/admin/members" page={page} query={query} rows={items.length} />
    </div>
  );
}
