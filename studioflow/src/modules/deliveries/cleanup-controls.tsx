import { CheckCheck, ExternalLink, Undo2 } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { saveDelivery } from "./actions";

type CleanupControlsProps = {
  bookingId: string;
  revision: string;
  description: string;
  folderUrl: string;
  recorded: boolean;
};

export function CleanupControls({
  bookingId,
  revision,
  description,
  folderUrl,
  recorded,
}: CleanupControlsProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {!recorded && (
        <Button asChild size="sm" variant="outline">
          <a target="_blank" rel="noopener noreferrer" href={folderUrl}>
            Abrir en Drive <ExternalLink />
          </a>
        </Button>
      )}
      <ActionForm
        key={revision}
        action={saveDelivery}
        confirmLabel={recorded ? "Volver a pendientes" : "Confirmar borrado"}
        confirmation={
          recorded
            ? "La carpeta de " +
              description +
              " volverá a la lista para borrar. Esta corrección solo cambia el registro en LatinVM. Los archivos seguirán como estén en Drive."
            : "¿Ya borraste en Drive la carpeta de " +
              description +
              "? LatinVM solo registra tu confirmación. El acceso del cliente seguirá cerrado."
        }
      >
        <input type="hidden" name="intent" value={recorded ? "undoDeletion" : "confirmDeletion"} />
        <input type="hidden" name="bookingId" value={bookingId} />
        <input type="hidden" name="revision" value={revision} />
        <Button type="submit" size="sm" variant={recorded ? "ghost" : "default"}>
          {recorded ? (
            <>
              <Undo2 /> Corregir registro
            </>
          ) : (
            <>
              <CheckCheck /> Marcar como borrada
            </>
          )}
        </Button>
      </ActionForm>
    </div>
  );
}
