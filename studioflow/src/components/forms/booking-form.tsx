"use client";

import { useState } from "react";
import { BookingHoursFields } from "@/components/bookings/booking-hours-fields";
import { NativeSelect } from "@/components/ui/native-select";
import { availableQuota, hourlyRate } from "@/lib/quota-label";
import { ActionForm } from "@/components/forms/action-form";
import type { AppRole } from "@/modules/auth/types";
import { createAdminBookingAction, createMemberBookingAction } from "@/modules/bookings/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

type SpaceOption = Awaited<ReturnType<typeof import("@/modules/bookings/queries").listBookingSpaceOptions>>[number];
type MemberOption = Awaited<ReturnType<typeof import("@/modules/bookings/queries").listBookingMemberOptions>>[number];

type BookingFormProps = {
  role: AppRole;
  initial?: { date?: string; spaceId?: string; memberId?: string };
  spaceOptions: SpaceOption[];
  memberOptions?: MemberOption[];
};

export function BookingForm({ initial, role, spaceOptions, memberOptions = [] }: BookingFormProps) {
  const action = role === "member" ? createMemberBookingAction : createAdminBookingAction;
  const [memberId, setMemberId] = useState(initial?.memberId ?? "");
  const [spaceId, setSpaceId] = useState(initial?.spaceId ?? "");
  const member = memberOptions.find((item) => item.id === memberId);
  const space = spaceOptions.find((item) => item.id === spaceId);

  return (
    <Card className="rounded-xl border-border">
      <CardHeader>
        <CardTitle>{role === "member" ? "Reservar espacio" : "Crear reserva"}</CardTitle>
      </CardHeader>
      <CardContent>
        <ActionForm action={action} className="grid gap-5 md:grid-cols-2">
          {role !== "member" ? (
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="memberId">Miembro</Label>
              <NativeSelect
                id="memberId"
                name="memberId"
                value={member?.id ?? ""}
                onChange={(event) => setMemberId(event.target.value)}
                required
              >
                <option value="" disabled>
                  Seleccionar miembro
                </option>
                {memberOptions.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName} · {member.planName} · {availableQuota(member.quotaRemaining)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="spaceId">Espacio</Label>
            <NativeSelect
              id="spaceId"
              name="spaceId"
              value={space?.id ?? ""}
              onChange={(event) => setSpaceId(event.target.value)}
              required
            >
              <option value="" disabled>
                Seleccionar espacio
              </option>
              {spaceOptions.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name} · {hourlyRate(space.hourlyQuotaCost)}
                </option>
              ))}
            </NativeSelect>
          </div>

          {initial?.date && <p className="text-sm text-muted-foreground md:col-span-2">Revisá el horario sugerido. La disponibilidad se valida al confirmar.</p>}
          <BookingHoursFields
            start={initial?.date && initial.date + "T09:00"}
            end={initial?.date && initial.date + "T10:00"}
            rate={space?.hourlyQuotaCost}
            remaining={member?.quotaRemaining}
          />

          <div className="flex justify-end border-t pt-4 md:col-span-2">
            <Button className="w-full sm:w-auto" type="submit">Confirmar reserva</Button>
          </div>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
