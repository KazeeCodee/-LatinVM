export function WorkspaceLoading() {
  return (
    <div role="status" aria-busy="true" className="space-y-5 motion-safe:animate-pulse">
      <span className="sr-only">Cargando sección…</span>
      <div className="h-8 w-44 rounded-md bg-muted" />
      <div className="space-y-5 rounded-xl border bg-card p-5">
        <div className="h-6 w-1/2 rounded bg-muted" />
        {[85, 70, 90, 65].map((width) => (
          <div key={width} style={{ width: width + "%" }} className="h-4 rounded bg-muted" />
        ))}
      </div>
    </div>
  );
}
