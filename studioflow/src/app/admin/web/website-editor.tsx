"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ExternalLink, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditorDialog } from "@/components/ui/editor-dialog";
import { Input } from "@/components/ui/input";
import { boardSize, validateCatalog, validLocation, type Published, type Entry } from "@/modules/website/catalog.mjs";

type Tab = "photos" | "works";
type Props = { initial: Published; site: string };

async function send(action: string, content: Published | Blob) {
  const image = content instanceof Blob;
  const response = await fetch("/api/catalog?action=" + action, {
    method: "POST", headers: { "X-LatinVM-Editor": "1", "Content-Type": image ? "application/octet-stream" : "application/json" },
    body: image ? content : JSON.stringify(content),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || "No se pudo guardar. Volvé a intentar.");
  return result;
}

function move(rows: Entry[], from: number, to: number) {
  const copy = [...rows];
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}

function imageUrl(value: string, site: string) {
  return validLocation(value, true) ? new URL(value, site).href : "";
}

export function WebsiteEditor({ initial, site }: Props) {
  const [published, setPublished] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [tab, setTab] = useState<Tab>("photos");
  const [editing, setEditing] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dragged = useRef<number | null>(null);
  const photos = tab === "photos";
  const rows = draft[tab];
  const dirty = JSON.stringify(draft) !== JSON.stringify(published);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(next: Entry[]) {
    setDraft({ ...draft, [tab]: next });
    setMessage("");
    setError("");
    setEditing(null);
  }

  async function publish() {
    setPending(true);
    setError("");
    try {
      const next = await send("publish", draft);
      setPublished(next);
      setDraft(next);
      setMessage("Cambios publicados en la web.");
    } catch (e) { setError((e as Error).message); }
    finally { setPending(false); }
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Página web</h1>
        <Button asChild variant="outline"><a href={site} target="_blank" rel="noreferrer">Ver sitio <ExternalLink /></a></Button>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl bg-muted p-1">
          {(["photos", "works"] as const).map(key => (
            <Button key={key} size="sm" variant={key === tab ? "outline" : "ghost"} aria-pressed={key === tab}
              onClick={() => { setTab(key); dragged.current = null; }}>
              {key === "photos" ? "Tablón de fotos" : "Trabajos"} · {draft[key].length}
            </Button>
          ))}
        </div>
        <Button disabled={pending || rows.length >= 100} onClick={() => setEditing(rows.length)}>
          <Plus /> {photos ? "Agregar foto" : "Agregar trabajo"}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {photos ? `Las primeras ${boardSize} fotos aparecen en el tablón. Las demás se ven en «Ver más».`
          : "Este orden se aplica en la portada y en el portfolio completo."} Arrastrá las tarjetas o usá las flechas para cambiar el orden.
      </p>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" inert={pending}>
        {rows.map((row, index) => (
          <li key={tab + index} className="group min-w-0 overflow-hidden rounded-xl border bg-card shadow-xs"
            draggable onDragStart={() => { dragged.current = index; }}
            onDragEnd={() => { dragged.current = null; }} onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              if (dragged.current !== null) update(move(rows, dragged.current, index));
              dragged.current = null;
            }}>
            <button type="button" className="block w-full cursor-pointer text-left" aria-label={"Editar " + row.title}
              onClick={() => setEditing(index)}>
              <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                <Image unoptimized fill src={imageUrl(row.image, site)} alt="" draggable={false} referrerPolicy="no-referrer"
                  className="object-cover transition-transform group-hover:scale-105" />
                <span className="absolute top-2 left-2 rounded-md bg-black/75 px-2 py-1 text-xs text-white">
                  {index + 1}{photos && index >= boardSize && " · Ver más"}
                </span>
              </div>
              <div className="truncate px-3 pt-3 text-sm font-medium" title={row.title}>{row.title}</div>
              <div className="truncate px-3 pt-1 text-xs text-muted-foreground">
                {photos ? (row.href ? "Con enlace" : "Sin enlace") : row.category || new URL(row.href, site).hostname}
              </div>
            </button>
            <div className="flex flex-wrap items-center justify-between px-1 py-1.5 sm:px-2">
              <GripVertical aria-hidden className="hidden size-4 cursor-grab text-muted-foreground sm:block" />
              <Button size="icon-sm" variant="ghost" aria-label={"Adelantar " + row.title}
                disabled={index === 0} onClick={() => update(move(rows, index, index - 1))}><ArrowLeft /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={"Atrasar " + row.title}
                disabled={index === rows.length-1} onClick={() => update(move(rows, index, index + 1))}><ArrowRight /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={"Modificar " + row.title}
                onClick={() => setEditing(index)}><Pencil /></Button>
            </div>
          </li>
        ))}
      </ol>
      {!rows.length && <p className="py-10 text-center text-muted-foreground">Todavía no hay elementos en esta sección.</p>}
      <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 shadow-md">
        <p role={error ? "alert" : "status"} className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {error || (dirty ? "Cambios sin publicar en esta pestaña" : message || "Todo publicado")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={!dirty || pending} onClick={() => {
            if (confirm("¿Descartar los cambios de ambas secciones?")) { setDraft(published); setMessage(""); setError(""); }
          }}>Descartar</Button>
          <Button disabled={!dirty || pending} onClick={publish}>{pending ? "Publicando…" : "Publicar cambios"}</Button>
        </div>
      </footer>
      {editing !== null && <EditEntry tab={tab} site={site} index={editing} draft={draft} update={update} close={() => setEditing(null)} />}
    </section>
  );
}

function EditEntry({ draft, index, tab, site, close, update }: {
  draft: Published; index: number; tab: Tab; site: string; close: () => void; update: (rows: Entry[]) => void;
}) {
  const photos = tab === "photos";
  const rows = draft[tab];
  const item = rows[index];
  const [url, setUrl] = useState(item?.image ?? "");
  const [file, setFile] = useState<File>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLImageElement>(null);
  const [blob, setBlob] = useState("");
  useEffect(() => () => { if (blob) URL.revokeObjectURL(blob); }, [blob]);
  const src = file ? blob : imageUrl(url.trim(), site);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const entry = { title: String(data.get("title")), category: String(data.get("category") || ""),
        image: file ? "/assets/preview.webp" : url.trim(), href: String(data.get("href") || "") };
      const next = rows.slice();
      if (item) next.splice(index, 1);
      const position = Number(data.get("position")) - 1;
      next.splice(position, 0, entry);
      const valid = validateCatalog({ ...draft, [tab]: next })[tab];
      if (file || url !== item?.image) {
        if (!preview.current) throw new Error("Elegí una foto o pegá una dirección HTTPS válida.");
        try { await preview.current.decode(); } catch { throw new Error("No se pudo leer la imagen."); }
      }
      if (file) valid[position].image = (await send("upload", await optimize(file))).image;
      update(valid);
    } catch (e) { setError((e as Error).message); }
    finally { setPending(false); }
  }

  return (
    <EditorDialog title={(item ? "Editar " : "Agregar ") + (photos ? "foto" : "trabajo")}
      description="Aplicá el cambio y después publicá la lista para que aparezca en la web." pending={pending} close={close}>
      <form className="space-y-4 overflow-y-auto p-5 text-sm" onSubmit={save}>
        <fieldset disabled={pending} className="space-y-3">
          <div className="relative flex h-44 items-center justify-center rounded-lg bg-muted">
            {src ? <Image key={src} ref={preview} unoptimized fill src={src} className="object-contain" alt="Vista previa" referrerPolicy="no-referrer" /> : "Elegí una imagen"}
          </div>
          <label className="block space-y-1">Imagen JPG, PNG o WebP (hasta 25 MB)
            <Input type="file" accept="image/jpeg,image/png,image/webp" ref={fileInput} onChange={event => {
              const chosen = event.target.files?.[0];
              if (!chosen) return;
              if (!["image/jpeg","image/png","image/webp"].includes(chosen.type) || chosen.size > 25 * 1024 * 1024) {
                event.target.value = "";
                setFile(undefined);
                setError("Elegí un JPG, PNG o WebP de hasta 25 MB.");
                return;
              }
              setError(""); setFile(chosen); setBlob(URL.createObjectURL(chosen)); setUrl("");
            }} />
          </label>
          <label className="block space-y-1">O pegá la dirección de la imagen
            <Input value={url} maxLength={2048} placeholder="https://…" onChange={event => {
              setUrl(event.target.value); setFile(undefined); setBlob("");
              if (fileInput.current) fileInput.current.value = "";
            }} />
          </label>
          <label className="block space-y-1">{photos ? "Descripción de la foto" : "Título"}
            <Input name="title" defaultValue={item?.title} required maxLength={110} /></label>
          {!photos && <label className="block space-y-1">Epígrafe
            <Input name="category" defaultValue={item?.category} maxLength={70} /></label>}
          <label className="block space-y-1">{photos ? "Enlace (opcional)" : "Enlace del trabajo"}
            <Input name="href" defaultValue={item?.href} required={!photos} maxLength={2048} /></label>
          <label className="block max-w-32 space-y-1">Posición
            <Input name="position" type="number" defaultValue={index+1} min={1} max={rows.length+(item ? 0 : 1)} required /></label>
        </fieldset>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          {item && <Button type="button" variant="outline" className="text-destructive" disabled={pending}
            onClick={() => { if (confirm(`¿Eliminar «${item.title}»?`)) update(rows.filter((_, i) => i !== index)); }}>
            <Trash2 /> Eliminar</Button>}
          <Button type="submit" className="ml-auto" disabled={pending}>{pending ? "Guardando…" : "Aplicar cambio"}</Button>
        </div>
      </form>
    </EditorDialog>
  );
}

async function optimize(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.88));
  if (!blob || blob.size > 3 * 1024 * 1024) throw new Error("Elegí una imagen más chica.");
  return blob;
}
