"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function Workspace({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const params = useSearchParams();
  const key = pathname + "?" + (params?.toString() ?? "");
  const positions = useRef(new Map<string, number>());
  const restoring = useRef(false);

  useLayoutEffect(() => {
    const onPop = () => { restoring.current = true; };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    const panel = main.current!;
    const top = restoring.current ? positions.current.get(key) ?? 0 : 0;
    restoring.current = false;
    if (window.location.hash) return;

    panel.scrollTop = top;
    // Back may first render a short loading placeholder. Restore after streaming.
    const observer = top > panel.scrollTop ? new ResizeObserver(() => {
      panel.scrollTop = top;
      if (panel.scrollTop >= top || !panel.querySelector("[aria-busy=true]")) {
        observer?.disconnect();
      }
    }) : null;
    observer?.observe(panel.firstElementChild!);
    function remember() {
      positions.current.set(key, panel.scrollTop);
      if (positions.current.size > 100) {
        const oldest = positions.current.keys().next().value;
        if (oldest) positions.current.delete(oldest);
      }
    }
    panel.addEventListener("scroll", remember, { passive: true });
    return () => {
      observer?.disconnect();
      panel.removeEventListener("scroll", remember);
    };
  }, [key]);

  return (
    <main
      ref={main}
      id="contenido"
      tabIndex={-1}
      className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-none lg:[scrollbar-gutter:stable]"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6 xl:px-8">
        {children}
      </div>
    </main>
  );
}
