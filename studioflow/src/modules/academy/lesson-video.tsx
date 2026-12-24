"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

type Player = { getVideoUrl: () => string; destroy: () => void };
type YouTube = {
  ready: (callback: () => void) => void;
  Player: new (
    frame: HTMLIFrameElement,
    options: {
      events: {
        onStateChange: (event: { data: number; target: Player }) => void;
        onError: (event: { data: number }) => void;
      };
    },
  ) => Player;
};

function PlayerFrame({
  video,
  title,
  origin,
  finish,
}: {
  video: string;
  title: string;
  origin: string;
  finish: (result: "ended" | "error") => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const container = host.current;
    if (!container) return;
    // Keep the inline player usable even if the optional event API is blocked.
    const iframe = document.createElement("iframe");
    iframe.title = title;
    iframe.className = "h-full w-full border-0";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allow = "encrypted-media";
    iframe.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
    const params = new URLSearchParams({
      controls: "0",
      rel: "0",
      playsinline: "1",
      fs: "0",
      enablejsapi: "1",
      origin,
    });
    iframe.src = "https://www.youtube.com/embed/" + video + "?" + params;
    container.replaceChildren(iframe);
    return () => container.replaceChildren();
  }, [video, title, origin]);
  useEffect(() => {
    if (!ready) return;
    const api = (window as Window & { YT?: YouTube }).YT;
    const iframe = host.current?.querySelector("iframe");
    if (!iframe || !api?.ready) return;
    let alive = true;
    let player: Player | undefined;
    api.ready(() => {
      if (!alive) return;
      player = new api.Player(iframe, {
        events: {
          onStateChange({ data, target }) {
            if (!alive) return;
            if (data === 0) finish("ended");
            if (data === 1) {
              const active = new URL(target.getVideoUrl(), window.location.href).searchParams.get("v");
              if (active && active !== video) finish("ended");
            }
          },
          onError({ data }) {
            if (alive && [2, 5, 100, 101, 150, 153].includes(data)) finish("error");
          },
        },
      });
    });
    return () => {
      alive = false;
      player?.destroy();
    };
  }, [ready, video, finish]);
  return (
    <>
      <Script
        src="https://www.youtube.com/iframe_api"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div
        className="aspect-video min-h-[200px] w-full overflow-hidden rounded-xl border bg-black"
        ref={host}
      />
    </>
  );
}

export function LessonVideo({ video, title, origin }: { video: string; title: string; origin: string }) {
  const [result, setResult] = useState<"ended" | "error" | null>(null);
  if (!result) return <PlayerFrame video={video} title={title} origin={origin} finish={setResult} />;
  return (
    <section className="flex aspect-video min-h-[200px] flex-col items-center justify-center gap-4 rounded-xl border bg-card p-4 text-center">
      <p className="font-medium">
        {result === "ended"
          ? "Fin del video"
          : "No se pudo reproducir la clase. Si el problema sigue, avisale al estudio."}
      </p>
      <Button variant="outline" onClick={() => setResult(null)}>
        <RotateCcw />
        {result === "ended" ? "Volver a ver" : "Reintentar"}
      </Button>
    </section>
  );
}
