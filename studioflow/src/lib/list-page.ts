export const pageSize = 30;

export type ListParams = {
  q?: string | string[];
  page?: string | string[];
};

export function parseListParams({ q, page }: ListParams = {}) {
  return {
    query: typeof q === "string" ? q.trim().slice(0, 100) : "",
    page: typeof page === "string" && /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
  };
}

export function searchPattern(query: string) {
  return "%" + query.replace(/[\\%_]/g, (char) => "\\" + char) + "%";
}
