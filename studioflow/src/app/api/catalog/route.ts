import { z } from "zod";
import { getEnv } from "@/lib/env";
import { canManageWebsite } from "@/lib/permissions/guards";
import { getCurrentAuthContext } from "@/modules/auth/queries";
import { imagePath, validateCatalog } from "@/modules/website/catalog.mjs";
import { readPublication, publishCatalog } from "@/modules/website/store";
import { uploadWebImage } from "@/modules/website/upload";

export const dynamic = "force-dynamic";

const respond = (status: number, body: unknown) => Response.json(
  typeof body === "string" ? { error: body } : body,
  { status, headers: { "Cache-Control": "no-store" } },
);

export async function GET() {
  try { return respond(200, await readPublication()); }
  catch { return respond(503, "No se pudo leer la página web."); }
}

async function readBounded(request: Request, limit: number) {
  if (!request.body || Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) { await reader.cancel(); return null; }
    parts.push(value);
  }
  return Buffer.concat(parts);
}

export async function POST(request: Request) {
  const origin = getEnv().APP_URL;
  if (!origin || request.headers.get("origin") !== new URL(origin).origin ||
      request.headers.get("x-latinvm-editor") !== "1") return respond(403, "Origen inválido.");
  try {
    const context = await getCurrentAuthContext();
    if (!context) return respond(401, "Volvé a iniciar sesión.");
    const { profile } = context;
    if (profile.status !== "active" || profile.mustChangePassword || !canManageWebsite(profile.role)) {
      return respond(403, "Solo superadministración puede editar la página.");
    }
    const action = new URL(request.url).searchParams.get("action");
    if (action === "upload") {
      const raw = await readBounded(request, 3 * 1024 * 1024);
      if (!raw) return respond(413, "La imagen supera los 3 MB.");
      const image = await uploadWebImage(raw);
      return image ? respond(201, { image }) : respond(400, "Elegí una imagen JPG, PNG o WebP válida.");
    }
    if (action !== "publish") return respond(400, "Acción inválida.");
    const raw = await readBounded(request, 512 * 1024);
    if (!raw) return respond(413, "La publicación es demasiado grande.");
    let catalog;
    let revision: string;
    try {
      const data = JSON.parse(raw.toString());
      revision = z.uuid().parse(data.revision);
      catalog = validateCatalog(data);
      if ([...catalog.photos, ...catalog.works].some(row => imagePath.test(row.image))) {
        return respond(400, "Subí la imagen al nuevo almacenamiento antes de publicar.");
      }
    } catch { return respond(400, "Revisá el contenido y los enlaces de la publicación."); }
    const result = await publishCatalog(profile.id, revision, catalog);
    if (result === "forbidden") return respond(403, "Tu cuenta no puede publicar.");
    if (result === "conflict") return respond(409, "Otra persona publicó cambios. Recargá la página antes de continuar.");
    return respond(200, result);
  } catch { return respond(503, "No se pudo guardar el cambio. Volvé a intentar."); }
}
