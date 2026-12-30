"use client";

import { useState } from "react";
import { ExternalLink, FolderPlus, Save } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveDelivery } from "./actions";
import { normalizeDriveFolder } from "./drive";

export function DeliveryEditor({
  bookingId,
  current,
  revision,
  email,
}: {
  bookingId: string;
  current?: string;
  revision?: string;
  email: string;
}) {
  const [value, setValue] = useState(current ?? "");
  const destination = normalizeDriveFolder(value);
  const invalid = Boolean(value.trim() && !destination);
  return (
    <ActionForm action={saveDelivery} className="space-y-3">
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="revision" value={revision ?? ""} />
      <input type="hidden" name="intent" value={current ? "update" : "publish"} />
      <div className="space-y-2">
        <Label htmlFor="delivery-url">Carpeta de Google Drive</Label>
        <Input
          type="url"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          maxLength={2048}
          required
          placeholder="https://drive.google.com/drive/folders/…"
          aria-describedby="delivery-help"
          aria-invalid={invalid}
          id="delivery-url"
          name="folderUrl"
        />
        {invalid && (
          <p role="alert" className="text-sm text-destructive">
            Usá el enlace de una carpeta de drive.google.com, no el de un archivo.
          </p>
        )}
        <p id="delivery-help" className="text-sm leading-relaxed text-muted-foreground">
          Usá una carpeta exclusiva de esta sesión. En Drive, compartila con <strong className="break-all text-foreground">{email}</strong> como
          lector. Revisá los permisos al vencer el plazo. LatinVM solo controla el acceso desde la reserva.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={!destination || destination === current}>
          {current ? <Save /> : <FolderPlus />}
          {current ? "Guardar corrección" : "Publicar grabaciones"}
        </Button>
        {destination && destination !== current && (
          <Button asChild variant="outline">
            <a href={destination} target="_blank" rel="noopener noreferrer">
              Comprobar carpeta <ExternalLink />
            </a>
          </Button>
        )}
      </div>
    </ActionForm>
  );
}
