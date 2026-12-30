"use client";

import { useState } from "react";
import { MIN_BOOKING_HOURS, minimumBookingHours } from "@/lib/booking-duration";
import { hourCount } from "@/lib/quota-label";
import { calculateBookingQuota } from "@/services/bookings/calculate-booking-quota";
import { NativeSelect } from "@/components/ui/native-select";
import { ResourceForm } from "./resource-form";
import { createSpaceAction } from "@/modules/spaces/actions";
import { SpaceMediaManager } from "@/components/spaces/space-media-manager";
import { WeeklyAvailabilityEditor } from "@/components/forms/weekly-availability-editor";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type AvailabilityRuleValue = {
  dayOfWeek: number;
  isActive: boolean;
  startTime: string;
  endTime: string;
};

type SpaceFormValues = {
  name?: string;
  description?: string | null;
  imageUrl?: string | null;
  galleryUrls?: string[];
  videoLinks?: string[];
  capacity?: number | null;
  status?: "active" | "inactive" | "maintenance";
  hourlyQuotaCost?: number;
  minBookingHours?: number;
  maxBookingHours?: number;
  availabilityRules?: AvailabilityRuleValue[];
};

type SpaceFormProps = {
  action?: (formData: FormData) => void | Promise<void>;
  title?: string;
  submitLabel?: string;
  defaultValues?: SpaceFormValues;
  children?: React.ReactNode;
};

export function SpaceForm({
  action,
  title = "Crear espacio",
  submitLabel = "Guardar espacio",
  defaultValues,
  children,
}: SpaceFormProps) {
  const [rate, setRate] = useState(defaultValues?.hourlyQuotaCost ?? 1);
  const initialMinimum = minimumBookingHours(defaultValues?.minBookingHours ?? MIN_BOOKING_HOURS);
  const [minimum, setMinimum] = useState(initialMinimum);
  return (
    <Card className="rounded-xl border-border">
      <CardHeader className="border-b border-border/60 pb-4">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-1">
        <ResourceForm create={createSpaceAction} update={action} submitLabel={submitLabel} className="space-y-7">
          {children}

          {/* ── Información básica ─────────────────────────────────────────── */}
          <section className="space-y-5">
            <div>
              <p className="text-sm font-semibold text-foreground">Información básica</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Nombre, descripción y datos operativos del espacio.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="name">Nombre</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="Sala podcast"
                  defaultValue={defaultValues?.name ?? ""}
                  required
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="description">Descripción</Label>
                <Textarea
                  id="description"
                  name="description"
                  placeholder="Detalles operativos y equipamiento disponible."
                  defaultValue={defaultValues?.description ?? ""}
                  className="min-h-[80px] resize-y"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="capacity">Capacidad (personas)</Label>
                <Input
                  id="capacity"
                  name="capacity"
                  type="number"
                  min={1}
                  placeholder="Opcional"
                  defaultValue={defaultValues?.capacity ?? ""}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Estado</Label>
                <NativeSelect
                  id="status"
                  name="status"
                  defaultValue={defaultValues?.status ?? "active"}
                >
                  <option value="active">Activo</option>
                  <option value="inactive">Inactivo</option>
                  <option value="maintenance">Mantenimiento</option>
                </NativeSelect>
              </div>

              <div className="space-y-2">
                <Label htmlFor="hourlyQuotaCost">Horas del plan por hora reservada</Label>
                <Input
                  id="hourlyQuotaCost"
                  name="hourlyQuotaCost"
                  type="number"
                  min={1}
                  step={1}
                  aria-describedby="hour-rate-help"
                  onChange={(e) => setRate(e.currentTarget.valueAsNumber)}
                  defaultValue={defaultValues?.hourlyQuotaCost ?? 1}
                  required
                />
                <p id="hour-rate-help" className="text-xs text-muted-foreground" aria-live="polite">
                  {Number.isInteger(rate) && rate > 0
                    ? `Una reserva de ${hourCount(minimum)} descuenta ${hourCount(calculateBookingQuota({ durationHours: minimum, hourlyQuotaCost: rate }))} del plan.`
                    : "Ingresá un número entero a partir de 1."}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="minBookingHours">Reserva mínima (horas)</Label>
                <Input
                  id="minBookingHours"
                  name="minBookingHours"
                  type="number"
                  min={MIN_BOOKING_HOURS}
                  defaultValue={initialMinimum}
                  aria-describedby="minimum-hours-help"
                  onChange={(event) => {
                    const hours = event.currentTarget.valueAsNumber;
                    setMinimum(Number.isInteger(hours) ? minimumBookingHours(hours) : MIN_BOOKING_HOURS);
                  }}
                  required
                />
                <p id="minimum-hours-help" className="text-xs text-muted-foreground">
                  Todas las reservas deben durar al menos {MIN_BOOKING_HOURS} horas.
                </p>
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="maxBookingHours">Reserva máxima (horas)</Label>
                <Input
                  id="maxBookingHours"
                  name="maxBookingHours"
                  type="number"
                  min={minimum}
                  defaultValue={Math.max(initialMinimum, defaultValues?.maxBookingHours ?? 4)}
                  required
                />
              </div>
            </div>
          </section>

          {/* ── Media: imágenes y videos ───────────────────────────────────── */}
          <section className="space-y-5">
            <div>
              <p className="text-sm font-semibold text-foreground">Imágenes y videos</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Subí fotos del espacio y añadí links de YouTube para mostrar recorridos o demos
                sin cargar videos al servidor.
              </p>
            </div>

            <input type="hidden" name="currentImageUrl" value={defaultValues?.imageUrl ?? ""} />

            <SpaceMediaManager
              mainImageUrl={defaultValues?.imageUrl}
              initialGalleryUrls={defaultValues?.galleryUrls ?? []}
              initialVideoLinks={defaultValues?.videoLinks ?? []}
              spaceName={defaultValues?.name}
            />
          </section>

          {/* ── Disponibilidad semanal ─────────────────────────────────────── */}
          <section className="space-y-5">
            <div>
              <p className="text-sm font-semibold text-foreground">Disponibilidad semanal</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Definí uno o varios rangos por día para representar horarios partidos y pausas.
                Después podés agregar bloqueos puntuales.
              </p>
            </div>

            <WeeklyAvailabilityEditor initialRules={defaultValues?.availabilityRules} />
          </section>
        </ResourceForm>
      </CardContent>
    </Card>
  );
}
