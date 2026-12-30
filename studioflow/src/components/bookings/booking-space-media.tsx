import { useState } from "react";
import { AudioLines, Images, Maximize2, PlayCircle, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "@/lib/utils";
import { extractYoutubeId } from "@/modules/spaces/schema";
import type { BookingSpace } from "./booking-spaces";

function spaceMedia(space: BookingSpace) {
  const images = [...new Set([space.imageUrl, ...space.galleryUrls]
    .filter((url): url is string => Boolean(url)))];
  const videos = [...new Set(space.videoLinks.map(extractYoutubeId)
    .filter((id): id is string => Boolean(id && /^[\w-]+$/.test(id))))];
  return [
    ...images.map((src, index) => ({ src, videoId: null, label: `Foto ${index + 1}` })),
    ...videos.map((videoId, index) => ({
      src: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
      videoId,
      label: `Video ${index + 1}`,
    })),
  ];
}

function Photo({ src, alt, className, cover }: { src?: string; alt: string; className?: string; cover?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className={cn("flex h-full items-center justify-center bg-accent/60 text-primary/60",
        cover && "bg-slate-800 pb-24 text-violet-200/75")}>
        <AudioLines aria-hidden className={cover ? "size-14" : "size-1/4"} />
        <span className="sr-only">{failed ? "Imagen no disponible" : "Sin fotografía"}</span>
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)}
      className={cn("size-full object-cover", className)} />
  );
}

export function SpaceCover({ space }: { space: BookingSpace }) {
  const media = spaceMedia(space);
  const videos = media.filter((item) => item.videoId).length;
  const photos = media.length - videos;

  return (
    <span className="absolute inset-0 overflow-hidden bg-slate-800">
      <Photo key={media[0]?.src} src={media[0]?.src} alt="" cover
        className="object-[50%_56%] motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.04]" />
      {(photos > 1 || videos > 0) && (
        <span className="absolute top-3 right-3 flex items-center gap-2 rounded-lg bg-slate-950/70 px-2 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {photos > 0 && <span className="flex items-center gap-1"><Images aria-hidden className="size-4" /> {photos}</span>}
          {videos > 0 && <span className="flex items-center gap-1"><PlayCircle aria-hidden className="size-4" /> {videos}</span>}
        </span>
      )}
    </span>
  );
}

export function SpaceGallery({ space }: { space: BookingSpace }) {
  const media = spaceMedia(space);
  const [current, setCurrent] = useState(0);
  const item = media[current] ?? media[0];
  if (!item) return null;

  return (
    <div className="space-y-2">
      <div className="aspect-video overflow-hidden rounded-xl bg-muted md:aspect-[3/2]">
        {item.videoId ? (
          <iframe
            title={`${item.label} de ${space.name}`}
            src={`https://www.youtube.com/embed/${item.videoId}?rel=0`}
            className="size-full border-0"
            allow="encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <Dialog.Root>
            <Dialog.Trigger asChild>
              <button type="button" aria-label="Ampliar foto" className="relative block size-full cursor-zoom-in focus-visible:-outline-offset-2">
                <Photo key={item.src} src={item.src} alt={`${item.label} de ${space.name}`} />
                <span className="absolute right-3 bottom-3 grid size-9 place-items-center rounded-lg bg-slate-950/65 text-white">
                  <Maximize2 aria-hidden className="size-4" />
                </span>
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/90" />
              <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-[60]">
                <Dialog.Title className="sr-only">{item.label} de {space.name}</Dialog.Title>
                <Dialog.Close asChild>
                  <button type="button" aria-label="Cerrar foto" className="relative block size-full cursor-zoom-out p-3 focus-visible:-outline-offset-4">
                    <Photo src={item.src} alt={`${item.label} de ${space.name}`} className="object-contain" />
                    <span className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-slate-950/75 text-white">
                      <X aria-hidden className="size-5" />
                    </span>
                  </button>
                </Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}
      </div>
      {media.length > 1 && (
        <div role="group" aria-label="Fotos y videos" className="flex gap-2 overflow-x-auto p-1">
          {media.map((entry, index) => (
            <button key={entry.src} type="button" aria-label={`Ver ${entry.label.toLowerCase()}`}
              aria-pressed={current === index} onClick={() => setCurrent(index)}
              className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md opacity-70 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-popover">
              <Photo src={entry.src} alt="" />
              {entry.videoId && (
                <span className="absolute inset-0 grid place-items-center bg-slate-950/40 text-white">
                  <PlayCircle aria-hidden className="size-6" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
