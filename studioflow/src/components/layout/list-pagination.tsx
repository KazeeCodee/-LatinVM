import Link from "next/link";
import { pageSize } from "@/lib/list-page";
import { Button } from "@/components/ui/button";

type ListPaginationProps = {
  path: string;
  page: number;
  query: string;
  rows: number;
  params?: Record<string, string>;
};

export function ListPagination({ path, page, query, rows, params: filters }: ListPaginationProps) {
  if (rows <= pageSize && page === 1) return null;
  function href(target: number) {
    const params = new URLSearchParams(filters);
    if (query) params.set("q", query);
    if (target > 1) params.set("page", String(target));
    return params.size ? path + "?" + params.toString() : path;
  }

  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-center gap-3">
      {page > 1 && <Button asChild variant="outline"><Link href={href(rows ? page - 1 : 1)}>{rows ? "Anterior" : "Volver al inicio"}</Link></Button>}
      <span className="text-sm text-muted-foreground">Página {page}</span>
      {rows > pageSize && <Button asChild variant="outline"><Link href={href(page + 1)}>Siguiente</Link></Button>}
    </nav>
  );
}
