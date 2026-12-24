import { NativeSelect } from "@/components/ui/native-select";
import type { bookingConfig } from "@/components/ui/status-badge";
import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export type CalendarFiltersProps = {
  spaceOptions: { id: string; name: string }[];
  memberOptions: { id: string; fullName: string }[];
  selectedSpaceId?: string;
  selectedMemberId?: string;
  selectedStatus?: keyof typeof bookingConfig;
  date?: string;
  view?: string;
};

export function CalendarFilters({
  spaceOptions,
  memberOptions,
  selectedSpaceId,
  selectedMemberId,
  selectedStatus,
  date,
  view,
}: CalendarFiltersProps) {
  return (
    <Form action="/admin/calendar" className="grid grid-cols-1 gap-3 rounded-xl border bg-card p-3 min-[450px]:grid-cols-2 sm:p-4 lg:grid-cols-[1fr_1fr_1fr_auto]">
      {date && <input type="hidden" name="date" value={date} />}
      {view && <input type="hidden" name="view" value={view} />}
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="spaceId">Espacio</Label>
        <NativeSelect
          id="spaceId"
          name="spaceId"
          defaultValue={selectedSpaceId ?? ""}
        >
          <option value="">Todos</option>
          {spaceOptions.map((space) => (
            <option key={space.id} value={space.id}>
              {space.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="memberId">Miembro</Label>
        <NativeSelect
          id="memberId"
          name="memberId"
          defaultValue={selectedMemberId ?? ""}
        >
          <option value="">Todos</option>
          {memberOptions.map((member) => (
            <option key={member.id} value={member.id}>
              {member.fullName}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="status">Estado</Label>
        <NativeSelect
          id="status"
          name="status"
          defaultValue={selectedStatus ?? ""}
        >
          <option value="">Todos</option>
          <option value="confirmed">Confirmada</option>
          <option value="pending">Pendiente</option>
          <option value="completed">Completada</option>
          <option value="no_show">No asistió</option>
          <option value="cancelled_by_user">Cancelada por miembro</option>
          <option value="cancelled_by_admin">Cancelada por el equipo</option>
        </NativeSelect>
      </div>

      <div className="flex items-end gap-2">
        <Button type="submit" className="flex-1 lg:flex-auto">Aplicar</Button>
        <Button variant="ghost" className="flex-1 lg:flex-auto" asChild>
          <Link href={{ pathname: "/admin/calendar", query: { date, view } }}>Limpiar</Link>
        </Button>
      </div>
    </Form>
  );
}
